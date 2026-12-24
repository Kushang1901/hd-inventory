import { NextResponse, after } from "next/server";
import crypto from "crypto";
import { connectToDatabase, prisma } from "@/lib/db";
import { corsResponse, handleOptions } from "@/lib/cors";
import {
  TOTAL_CAPACITIES,
  createEmptyBookedCounts,
  getNightlyRoomRate,
  normalizeRoomType,
} from "@/lib/roomTypes";
import {
  InventoryConflictError,
  computeLiveInventory,
  generateUniqueBookingId,
  getLockKeysForRooms,
  isDuplicateKeyError,
  withInventoryLocks,
} from "@/lib/inventoryLock";

export async function OPTIONS() {
  return handleOptions();
}

// Price lookup helper (server-side safety verification)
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
      return 3000;
    default:
      return 1500;
  }
}


async function sendOwnerTelegramNotification(booking: any) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  
  if (!botToken) {
    console.warn("Telegram bot token is missing. Skipping owner notification.");
    return;
  }

  let chatIds: string[] = [];
  try {
    // Fetch subscribers from the telegram_subscribers database collection
    const subscribers = await prisma.telegramSubscriber.findMany();
    chatIds = subscribers.map((sub: any) => sub.chatId);
  } catch (err: any) {
    console.error("Failed to fetch telegram subscribers from database:", err.message);
  }

  // Fallback to TELEGRAM_CHAT_ID if it is set in the environment and no users have subscribed yet
  if (chatIds.length === 0 && process.env.TELEGRAM_CHAT_ID) {
    chatIds.push(process.env.TELEGRAM_CHAT_ID);
  }

  if (chatIds.length === 0) {
    console.warn("No Telegram subscribers found and no fallback TELEGRAM_CHAT_ID configured.");
    return;
  }

  // Format Dates nicely in Indian Standard Time (IST)
  const checkInDateStr = new Date(booking.checkIn).toLocaleDateString("en-IN", { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
  const checkOutDateStr = new Date(booking.checkOut).toLocaleDateString("en-IN", { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });

  // Format room details
  let roomDetails = "";
  if (booking.rooms && booking.rooms.length > 0) {
    roomDetails = booking.rooms.map((r: any) => {
      const mattressCount = r.guests > 2 && r.roomType !== "Standard" ? r.guests - 2 : 0;
      return `${r.quantity}x ${r.roomType} (${r.selectedSubtype})${mattressCount > 0 ? ` + ${mattressCount} Extra Mattress` : ''}`;
    }).join(", ");
  } else if (booking.roomType) {
    roomDetails = `${booking.roomType} (${booking.selectedSubtype || ""})`;
  }

  const escapeHTML = (text: string) => {
    if (!text) return "";
    return text.toString().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  };

  const cleanPhone = booking.phone ? booking.phone.toString().replace(/\D/g, "") : "N/A";
  const guestName = escapeHTML(booking.guestName);
  const roomDetailsEscaped = escapeHTML(roomDetails);
  const totalAmount = (booking.totalAmount || 0).toLocaleString("en-IN");
  const paidAmount = (booking.paidAmount || 0).toLocaleString("en-IN");
  const dueAmount = (booking.dueAmount || 0).toLocaleString("en-IN");
  const paymentStatus = escapeHTML(booking.paymentStatus || "N/A");
  const specialRequests = escapeHTML(booking.specialRequests || 'None');

  const htmlMessage = `<b>🛎️ NEW HOTEL BOOKING SUCCESS 🛎️</b>\n\n` +
    `Dear Owner,\n` +
    `A new stay reservation has been successfully booked and confirmed!\n\n` +
    `<b>📝 Booking Information:</b>\n` +
    `• <b>Booking ID:</b> ${booking.bookingId}\n` +
    `• <b>Guest Name:</b> ${guestName}\n` +
    `• <b>Phone Number:</b> +${cleanPhone}\n\n` +
    `<b>🛏️ Room Details:</b>\n` +
    `• <b>Room Type:</b> ${roomDetailsEscaped}\n` +
    `• <b>Stay Period:</b> ${checkInDateStr} to ${checkOutDateStr}\n\n` +
    `<b>💰 Tariff & Payment:</b>\n` +
    `• <b>Sum Stay Tariff:</b> ₹${totalAmount}\n` +
    `• <b>Paid Advance:</b> ₹${paidAmount}\n` +
    `• <b>Due Balance:</b> <b>₹${dueAmount}</b>\n` +
    `• <b>Payment Status:</b> ${paymentStatus}\n\n` +
    `<b>✍️ Special Requests:</b> ${specialRequests}\n\n` +
    `🎉 <b>Hotel Devang, Dwarka</b>`;

  const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
  for (const cid of chatIds) {
    try {
      console.log(`Sending Telegram booking message to: ${cid}...`);
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          chat_id: cid,
          text: htmlMessage,
          parse_mode: "HTML"
        })
      });
      const data = await response.json();
      console.log(`Telegram Owner Notification Response for ${cid}:`, data);
    } catch (error) {
      console.error(`Failed to notify chat ${cid} via Telegram:`, error);
    }
  }
}

async function sendOwnerTelegramConflictAlert(details: {
  guestName: string;
  phone: string;
  razorpayPaymentId: string;
  razorpayOrderId: string;
  checkInStr: string;
  checkOutStr: string;
  reason: string;
}) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return;

  let chatIds: string[] = [];
  try {
    const subscribers = await prisma.telegramSubscriber.findMany();
    chatIds = subscribers.map((sub: any) => sub.chatId);
  } catch {}
  if (chatIds.length === 0 && process.env.TELEGRAM_CHAT_ID) {
    chatIds.push(process.env.TELEGRAM_CHAT_ID);
  }
  if (chatIds.length === 0) return;

  const esc = (t: string) =>
    (t || "").toString().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const htmlMessage =
    `<b>⚠️ URGENT: PAYMENT CONFLICT ALERT ⚠️</b>\n\n` +
    `A guest's Razorpay payment succeeded, but the room could not be auto-confirmed:\n\n` +
    `• <b>Reason:</b> ${esc(details.reason)}\n` +
    `• <b>Guest:</b> ${esc(details.guestName)}\n` +
    `• <b>Phone:</b> ${esc(details.phone)}\n` +
    `• <b>Dates:</b> ${esc(details.checkInStr)} to ${esc(details.checkOutStr)}\n` +
    `• <b>Payment ID:</b> <code>${esc(details.razorpayPaymentId)}</code>\n` +
    `• <b>Order ID:</b> <code>${esc(details.razorpayOrderId)}</code>\n\n` +
    `Please contact the guest immediately to arrange a room or process a refund in Razorpay.`;

  const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
  for (const cid of chatIds) {
    try {
      await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: cid, text: htmlMessage, parse_mode: "HTML" }),
      });
    } catch {}
  }
}

export async function POST(request: Request) {
  try {
    await connectToDatabase();

    const {
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
      guestName,
      phone,
      dob,
      checkIn: checkInStr,
      checkOut: checkOutStr,
      rooms,
      specialRequests
    } = await request.json();

    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature || !guestName || !phone || !checkInStr || !checkOutStr || !rooms || rooms.length === 0) {
      return corsResponse(NextResponse.json({ success: false, error: "Missing verification or booking parameters" }, { status: 400 }));
    }

    // Verify signature
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      console.error("Critical: RAZORPAY_KEY_SECRET is not configured on the server.");
      return corsResponse(NextResponse.json({ success: false, error: "Payment verification system configuration error" }, { status: 500 }));
    }

    const text = `${razorpay_order_id}|${razorpay_payment_id}`;
    const generatedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(text)
      .digest("hex");

    const genBuf = Buffer.from(generatedSignature, "utf8");
    const sigBuf = Buffer.from(String(razorpay_signature), "utf8");
    const isSignatureValid = genBuf.length === sigBuf.length && crypto.timingSafeEqual(genBuf, sigBuf);

    if (!isSignatureValid) {
      return corsResponse(NextResponse.json({ success: false, error: "Payment verification failed. Invalid signature." }, { status: 400 }));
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

    // Fast idempotency check: if this payment/order was already confirmed, return it.
    const existingPayment = await prisma.booking.findFirst({
      where: {
        OR: [
          { razorpayPaymentId: razorpay_payment_id },
          { razorpayOrderId: razorpay_order_id },
        ],
      },
    });
    if (existingPayment) {
      return corsResponse(NextResponse.json({
        success: true,
        alreadyProcessed: true,
        message: "Payment already verified and booking confirmed!",
        booking: existingPayment,
      }));
    }

    const requestedCounts: { [key: string]: number } = createEmptyBookedCounts();
    for (const room of rooms) {
      const type = normalizeRoomType(room.roomType);
      if (type && requestedCounts[type] !== undefined) {
        requestedCounts[type] += Number(room.quantity) || 0;
      }
    }

    // Dynamic price sheet calculations on server side (Zero-Tampering Security)
    const dbPrices = await prisma.roomPrice.findMany({});
    const seasonalPrices = await prisma.seasonalPrice.findMany({
      where: {
        startDate: { lte: checkOut },
        endDate: { gte: checkIn }
      }
    });

    let calculatedTotal = 0;
    const timeDiff = Math.abs(checkOut.getTime() - checkIn.getTime());
    const nights = Math.max(1, Math.round(timeDiff / (1000 * 60 * 60 * 24)));

    const roomDetailsForSave = rooms.map((room: any) => {
      const canonicalRoomType = normalizeRoomType(room.roomType) || room.roomType;
      const qtyNum = Number(room.quantity) || 1;
      const guestsNum = Number(room.guests) || 1;
      const mattressCount = (guestsNum > 2 && canonicalRoomType !== "Standard") ? (guestsNum - 2) : 0;
      const mattressCharge = mattressCount * 350;

      let roomNightsSum = 0;
      for (let i = 0; i < nights; i++) {
        const nightDate = new Date(checkIn.getTime() + i * 24 * 60 * 60 * 1000);
        const baseRate = getNightlyRoomRate({
          roomType: canonicalRoomType,
          subtype: room.selectedSubtype,
          date: nightDate,
          dbPrices,
          seasonalPrices,
        });
        roomNightsSum += baseRate + mattressCharge;
      }

      const avgPricePerNight = Math.round(roomNightsSum / nights);
      calculatedTotal += roomNightsSum * qtyNum;

      return {
        roomType: canonicalRoomType,
        selectedSubtype: room.selectedSubtype,
        quantity: qtyNum,
        guests: guestsNum,
        extraMattress: guestsNum > 2 && canonicalRoomType !== "Standard",
        pricePerNight: avgPricePerNight
      };
    });

    const gstAmount = Math.ceil(calculatedTotal * 0.05);
    const totalWithGst = calculatedTotal + gstAmount;
    const advancePaid = Math.round(totalWithGst * 0.5);
    const balanceDue = totalWithGst - advancePaid;

    // Compute main fields for backwards compatibility
    const mainRoomType = rooms.map((r: any) => `${r.quantity}x ${normalizeRoomType(r.roomType) || r.roomType}`).join(", ");
    const mainSubtype = rooms.map((r: any) => r.selectedSubtype).join(", ");

    // Atomically lock affected (night, roomType) keys, re-check idempotency & availability
    // (excluding this guest's own RoomHold), create Booking, and mark hold CONVERTED.
    const lockKeys = getLockKeysForRooms(checkIn, checkOut, roomDetailsForSave);

    let result: { booking: any; alreadyProcessed: boolean };
    try {
      result = await withInventoryLocks(lockKeys, async (tx) => {
        const duplicateInTx = await tx.booking.findFirst({
          where: {
            OR: [
              { razorpayPaymentId: razorpay_payment_id },
              { razorpayOrderId: razorpay_order_id },
            ],
          },
        });
        if (duplicateInTx) {
          return { booking: duplicateInTx, alreadyProcessed: true };
        }

        const { isHotelFullyBlocked, blockedTypes, remainingByType } =
          await computeLiveInventory({
            client: tx,
            checkIn,
            checkOut,
            excludeOrderId: razorpay_order_id,
          });

        if (isHotelFullyBlocked) {
          await tx.roomHold.updateMany({
            where: { razorpayOrderId: razorpay_order_id, status: "ACTIVE" },
            data: { status: "RELEASED" },
          });
          throw new InventoryConflictError(
            `These dates were blocked while your payment was processing. Please contact management with Payment ID: ${razorpay_payment_id}`,
            409
          );
        }

        for (const type of Object.keys(TOTAL_CAPACITIES)) {
          const requested = requestedCounts[type];
          if (requested > 0) {
            if (blockedTypes.has(type)) {
              await tx.roomHold.updateMany({
                where: { razorpayOrderId: razorpay_order_id, status: "ACTIVE" },
                data: { status: "RELEASED" },
              });
              throw new InventoryConflictError(
                `${type} rooms were blocked while your payment was processing. Please contact management with Payment ID: ${razorpay_payment_id}`,
                409
              );
            }
            const remaining = remainingByType[type] ?? 0;
            if (requested > remaining) {
              await tx.roomHold.updateMany({
                where: { razorpayOrderId: razorpay_order_id, status: "ACTIVE" },
                data: { status: "RELEASED" },
              });
              throw new InventoryConflictError(
                `Overbooking protection: Only ${remaining} ${type} room(s) remain on these dates. Your payment (${razorpay_payment_id}) is recorded—our team has been alerted immediately to assist or refund you.`,
                409
              );
            }
          }
        }

        let createdBooking: any = null;
        for (let idAttempt = 0; idAttempt < 3; idAttempt++) {
          const bookingId = generateUniqueBookingId(checkIn);
          try {
            createdBooking = await tx.booking.create({
              data: {
                bookingId,
                guestName,
                phone,
                dob: dob || "N/A",
                checkIn,
                checkOut,
                rooms: roomDetailsForSave,
                roomType: mainRoomType,
                selectedSubtype: mainSubtype,
                totalAmount: totalWithGst,
                paidAmount: advancePaid,
                dueAmount: balanceDue,
                paymentStatus: "Advance Paid",
                bookingStatus: "Confirmed",
                specialRequests: specialRequests || "",
                razorpayOrderId: razorpay_order_id,
                razorpayPaymentId: razorpay_payment_id
              }
            });
            break;
          } catch (createErr: any) {
            if (isDuplicateKeyError(createErr) && idAttempt < 2) {
              continue;
            }
            throw createErr;
          }
        }

        await tx.roomHold.updateMany({
          where: { razorpayOrderId: razorpay_order_id, status: "ACTIVE" },
          data: { status: "CONVERTED" },
        });

        return { booking: createdBooking, alreadyProcessed: false };
      });
    } catch (lockErr: any) {
      if (lockErr instanceof InventoryConflictError) {
        after(() =>
          sendOwnerTelegramConflictAlert({
            guestName,
            phone,
            razorpayPaymentId: razorpay_payment_id,
            razorpayOrderId: razorpay_order_id,
            checkInStr,
            checkOutStr,
            reason: lockErr.message,
          })
        );
        return corsResponse(
          NextResponse.json(
            { success: false, error: lockErr.message },
            { status: lockErr.status }
          )
        );
      }
      throw lockErr;
    }

    if (!result.alreadyProcessed) {
      // Send Telegram confirmation after returning the HTTP response so checkout stays fast under traffic.
      after(() =>
        sendOwnerTelegramNotification(result.booking).catch((err) => {
          console.error("Failed to trigger owner Telegram notification:", err);
        })
      );
    }

    return corsResponse(NextResponse.json({
      success: true,
      alreadyProcessed: result.alreadyProcessed,
      message: "Payment verified and booking confirmed!",
      booking: result.booking
    }));

  } catch (err: any) {
    return corsResponse(NextResponse.json({ success: false, error: err.message || "Failed to finalize booking" }, { status: 500 }));
  }
}
