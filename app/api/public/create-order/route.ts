import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { connectToDatabase, prisma } from "@/lib/db";
import { corsResponse, handleOptions } from "@/lib/cors";
import {
  TOTAL_CAPACITIES,
  createEmptyBookedCounts,
  accumulateBookingRoomCounts,
  computeRestrictionBlockedCounts,
  getNightlyRoomRate,
  normalizeRoomType,
} from "@/lib/roomTypes";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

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

    // Verify room dates are not blocked
    const overlappingBlocks = await prisma.blockedDate.findMany({
      where: {
        startDate: { lte: checkOut },
        endDate: { gte: checkIn }
      }
    });

    const isHotelFullyBlocked = overlappingBlocks.some(block => block.roomType === "All");
    if (isHotelFullyBlocked) {
      return corsResponse(NextResponse.json({ success: false, error: "The hotel is completely blocked on these dates" }, { status: 400 }));
    }

    const blockedTypes = new Set(
      overlappingBlocks.map(block => normalizeRoomType(block.roomType) || block.roomType)
    );

    // Verify requested room capacity against live active bookings database records
    const activeOverlappingBookings = await prisma.booking.findMany({
      where: {
        bookingStatus: { not: "Cancelled" },
        checkIn: { lt: checkOut },
        checkOut: { gt: checkIn }
      }
    });

    const totalCapacities: { [key: string]: number } = { ...TOTAL_CAPACITIES };

    const bookedCounts: { [key: string]: number } = createEmptyBookedCounts();

    activeOverlappingBookings.forEach((b: any) => {
      accumulateBookingRoomCounts(b, bookedCounts);
    });

    const requestedCounts: { [key: string]: number } = createEmptyBookedCounts();

    for (const room of rooms) {
      const type = normalizeRoomType(room.roomType);
      if (type && requestedCounts[type] !== undefined) {
        requestedCounts[type] += Number(room.quantity) || 0;
      }
    }

    const overlappingRestrictions = await prisma.roomRestriction.findMany({
      where: {
        startDate: { lte: checkOut },
        endDate: { gte: checkIn }
      }
    });
    const restrictionBlockedCounts = computeRestrictionBlockedCounts(overlappingRestrictions);

    for (const type of Object.keys(totalCapacities)) {
      const requested = requestedCounts[type];
      if (requested > 0) {
        const effectiveCap = Math.max(0, totalCapacities[type] - (restrictionBlockedCounts[type] || 0));
        const booked = bookedCounts[type] || 0;
        const remaining = Math.max(0, effectiveCap - booked);
        
        if (requested > remaining) {
          return corsResponse(NextResponse.json({
            success: false,
            error: `Overbooking protection: Only ${remaining} ${type} room(s) are available on these dates, but you requested ${requested}.`
          }, { status: 400 }));
        }
      }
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
    const nights = Math.round(timeDiff / (1000 * 60 * 60 * 24));

    for (const room of rooms) {
      const canonicalRoomType = normalizeRoomType(room.roomType) || room.roomType;
      const { selectedSubtype, quantity, guests } = room;
      
      if (!canonicalRoomType || !selectedSubtype || !quantity || !guests) {
        return corsResponse(NextResponse.json({ success: false, error: "Missing parameters inside room details" }, { status: 400 }));
      }

      if (blockedTypes.has(canonicalRoomType)) {
        return corsResponse(NextResponse.json({ success: false, error: `${canonicalRoomType} is blocked on the selected dates` }, { status: 400 }));
      }

      // Check capacity rules
      const maxAllowed = canonicalRoomType === "Standard" ? 2 : 5;
      if (guests > maxAllowed) {
        return corsResponse(NextResponse.json({
          success: false, 
          error: `${canonicalRoomType} rooms only allow a maximum of ${maxAllowed} persons. You entered ${guests} persons.`
        }, { status: 400 }));
      }

      // Calculate the fare night-by-night
      let roomTotalRate = 0;
      const mattressCount = (guests > 2 && canonicalRoomType !== "Standard") ? (guests - 2) : 0;
      const mattressCharge = mattressCount * 350;

      for (let i = 0; i < nights; i++) {
        const nightDate = new Date(checkIn.getTime() + i * 24 * 60 * 60 * 1000);
        const baseRate = getNightlyBaseRate(canonicalRoomType, selectedSubtype, nightDate);
        roomTotalRate += baseRate + mattressCharge;
      }

      computedTotalAmount += roomTotalRate * quantity;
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
        totalAmount: totalWithGst
      }
    };

    const order = await razorpay.orders.create(razorpayOptions);

    return corsResponse(NextResponse.json({
      success: true,
      keyId: process.env.RAZORPAY_KEY_ID || "",
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      totalBookingAmount: totalWithGst
    }));

  } catch (err: any) {
    return corsResponse(NextResponse.json({ success: false, error: err.message || "Razorpay order creation failed" }, { status: 500 }));
  }
}
