import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { connectToDatabase, prisma } from "@/lib/db";
import { corsResponse, handleOptions } from "@/lib/cors";
import {
  TOTAL_CAPACITIES,
  createEmptyBookedCounts,
  getNightlyRoomRate,
  normalizeRoomType,
} from "@/lib/roomTypes";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import {
  HOLD_DURATION_MS,
  InventoryConflictError,
  computeLiveInventory,
  getLockKeysForRooms,
  withInventoryLocks,
} from "@/lib/inventoryLock";

export async function OPTIONS(request: Request) {
  return handleOptions(request);
}

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || "",
  key_secret: process.env.RAZORPAY_KEY_SECRET || ""
});

// Price lookup helper (Dynamic lookup on server side for safety)
async function getRoomRate(roomType: string, subtype: string): Promise<number> {
  const isAC = subtype.includes("AC") && !subtype.includes("Non-AC");
  const subtypeNormalized = isAC ? "AC" : "Non-AC";
  
  try {
    const record = await prisma.roomPrice.findFirst({
      where: { roomType, subtype: subtypeNormalized }
    });
    if (record) {
      return record.price;
    }
  } catch (err) {
    console.error("Error querying RoomPrice database collection:", err);
  }

  // Fallbacks:
  switch (roomType) {
    case "Standard":
      return isAC ? 1500 : 1200;
    case "Deluxe":
      return isAC ? 1700 : 1400;
    case "Super Deluxe":
      return isAC ? 1900 : 1600;
    case "Suite":
      return 3000; // Suite only has AC
    default:
      return 1500;
  }
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`create-order:${ip}`, 10, 60_000);
    if (!limit.allowed) {
      return corsResponse(
        NextResponse.json(
          { success: false, error: `Too many order attempts. Please wait ${limit.retryAfterSeconds}s.` },
          { status: 429 }
        ),
        request
      );
    }

    await connectToDatabase();
    
    const { checkIn: checkInStr, checkOut: checkOutStr, rooms } = await request.json();

    if (!checkInStr || !checkOutStr || !rooms || !Array.isArray(rooms) || rooms.length === 0) {
      return corsResponse(NextResponse.json({ success: false, error: "Missing required booking details" }, { status: 400 }));
    }

    const checkIn = new Date(checkInStr.split("T")[0] + "T00:00:00.000Z");
    const checkOut = new Date(checkOutStr.split("T")[0] + "T00:00:00.000Z");

    if (isNaN(checkIn.getTime()) || isNaN(checkOut.getTime()) || checkIn >= checkOut) {
      return corsResponse(NextResponse.json({ success: false, error: "Invalid booking dates" }, { status: 400 }));
    }

    // Enforce 3-month rolling booking window limit
    const maxFutureDate = new Date();
    maxFutureDate.setUTCMonth(maxFutureDate.getUTCMonth() + 3);
    maxFutureDate.setUTCHours(23, 59, 59, 999);
    if (checkIn > maxFutureDate) {
      return corsResponse(NextResponse.json({ success: false, error: "Bookings are only allowed within the next 3 months." }, { status: 400 }));
    }

    // Validate room parameters & compute requested counts before acquiring DB lock
    const requestedCounts: { [key: string]: number } = createEmptyBookedCounts();
    const holdRoomsData: Array<{
      roomType: string;
      selectedSubtype: string;
      quantity: number;
      guests: number;
      extraMattress: boolean;
      pricePerNight: number;
    }> = [];

    for (const room of rooms) {
      const canonicalRoomType = normalizeRoomType(room.roomType) || room.roomType;
      const { selectedSubtype, quantity, guests } = room;
      const qtyNum = Number(quantity);
      const guestsNum = Number(guests);

      if (!canonicalRoomType || !selectedSubtype || !Number.isInteger(qtyNum) || qtyNum <= 0 || !Number.isInteger(guestsNum) || guestsNum <= 0) {
        return corsResponse(NextResponse.json({ success: false, error: "Invalid parameters inside room details" }, { status: 400 }));
      }

      if (requestedCounts[canonicalRoomType] !== undefined) {
        requestedCounts[canonicalRoomType] += qtyNum;
      } else {
        return corsResponse(NextResponse.json({ success: false, error: `Unknown room type: ${room.roomType}` }, { status: 400 }));
      }

      // Check capacity rules
      const maxAllowed = canonicalRoomType === "Standard" ? 2 : 5;
      if (guestsNum > maxAllowed) {
        return corsResponse(NextResponse.json({
          success: false,
          error: `${canonicalRoomType} rooms only allow a maximum of ${maxAllowed} persons. You entered ${guestsNum} persons.`
        }, { status: 400 }));
      }

      holdRoomsData.push({
        roomType: canonicalRoomType,
        selectedSubtype,
        quantity: qtyNum,
        guests: guestsNum,
        extraMattress: guestsNum > 2 && canonicalRoomType !== "Standard",
        pricePerNight: 0,
      });
    }

    // Validate rooms capacity and compute totals night-by-night
    const dbPrices = await prisma.roomPrice.findMany({});
    const seasonalPrices = await prisma.seasonalPrice.findMany({
      where: {
        startDate: { lte: checkOut },
        endDate: { gte: checkIn }
      }
    });

    const getNightlyBaseRate = (roomType: string, subtype: string, date: Date) => {
      return getNightlyRoomRate({ roomType, subtype, date, dbPrices, seasonalPrices });
    };

    let computedTotalAmount = 0;
    const timeDiff = Math.abs(checkOut.getTime() - checkIn.getTime());
    const nights = Math.max(1, Math.round(timeDiff / (1000 * 60 * 60 * 24)));

    for (const room of holdRoomsData) {
      const mattressCount = (room.guests > 2 && room.roomType !== "Standard") ? (room.guests - 2) : 0;
      const mattressCharge = mattressCount * 350;
      let roomTotalRate = 0;

      for (let i = 0; i < nights; i++) {
        const nightDate = new Date(checkIn.getTime() + i * 24 * 60 * 60 * 1000);
        const baseRate = getNightlyBaseRate(room.roomType, room.selectedSubtype, nightDate);
        roomTotalRate += baseRate + mattressCharge;
      }

      room.pricePerNight = Math.round(roomTotalRate / nights);
      computedTotalAmount += roomTotalRate * room.quantity;
    }

    // Atomically lock affected (night, roomType) keys, verify availability,
    // and reserve a temporary 10-minute hold BEFORE creating the Razorpay order.
    const lockKeys = getLockKeysForRooms(checkIn, checkOut, holdRoomsData);
    const holdExpiresAt = new Date(Date.now() + HOLD_DURATION_MS);

    let createdHold;
    try {
      createdHold = await withInventoryLocks(lockKeys, async (tx) => {
        const { isHotelFullyBlocked, blockedTypes, remainingByType } =
          await computeLiveInventory({
            client: tx,
            checkIn,
            checkOut,
          });

        if (isHotelFullyBlocked) {
          throw new InventoryConflictError("The hotel is completely blocked on these dates", 400);
        }

        for (const type of Object.keys(TOTAL_CAPACITIES)) {
          const requested = requestedCounts[type];
          if (requested > 0) {
            if (blockedTypes.has(type)) {
              throw new InventoryConflictError(`${type} is blocked on the selected dates`, 400);
            }
            const remaining = remainingByType[type] ?? 0;
            if (requested > remaining) {
              throw new InventoryConflictError(
                `High booking traffic: Only ${remaining} ${type} room(s) are currently available on these dates, but you requested ${requested}. Please try again in a moment.`,
                409
              );
            }
          }
        }

        return await tx.roomHold.create({
          data: {
            checkIn,
            checkOut,
            rooms: holdRoomsData,
            status: "ACTIVE",
            expiresAt: holdExpiresAt,
          },
        });
      });
    } catch (lockErr: any) {
      if (lockErr instanceof InventoryConflictError) {
        return corsResponse(
          NextResponse.json(
            { success: false, error: lockErr.message },
            { status: lockErr.status }
          )
        );
      }
      throw lockErr;
    }

    // Generate Razorpay Order for the 50% advance booking payment (including 5% GST)
    const gstAmount = Math.ceil(computedTotalAmount * 0.05);
    const totalWithGst = computedTotalAmount + gstAmount;
    const advanceAmount = Math.round(totalWithGst * 0.5); // in INR

    const razorpayOptions = {
      amount: advanceAmount * 100, // in paise
      currency: "INR",
      receipt: `devang_rcpt_${Date.now()}`,
      notes: {
        checkIn: checkInStr,
        checkOut: checkOutStr,
        totalAmount: totalWithGst,
        holdId: createdHold.id,
      }
    };

    let order;
    try {
      order = await razorpay.orders.create(razorpayOptions);
    } catch (rzpErr) {
      // Release the temporary hold immediately if Razorpay order creation fails.
      await prisma.roomHold.update({
        where: { id: createdHold.id },
        data: { status: "RELEASED" },
      }).catch(() => {});
      throw rzpErr;
    }

    // Attach the Razorpay orderId to the active hold so verify-payment can claim it.
    await prisma.roomHold.update({
      where: { id: createdHold.id },
      data: { razorpayOrderId: order.id },
    });

    return corsResponse(NextResponse.json({
      success: true,
      keyId: process.env.RAZORPAY_KEY_ID || "",
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      totalBookingAmount: totalWithGst,
      holdExpiresAt: holdExpiresAt.toISOString(),
    }));

  } catch (err: any) {
    return corsResponse(NextResponse.json({ success: false, error: err.message || "Razorpay order creation failed" }, { status: 500 }));
  }
}
