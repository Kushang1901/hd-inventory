import { NextResponse } from "next/server";
import { connectToDatabase, prisma } from "@/lib/db";
import { corsResponse, handleOptions } from "@/lib/cors";
import {
  TOTAL_CAPACITIES,
} from "@/lib/roomTypes";
import { computeLiveInventory } from "@/lib/inventoryLock";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET(request: Request) {
  try {
    await connectToDatabase();
    
    const { searchParams } = new URL(request.url);
    const checkInStr = searchParams.get("checkIn");
    const checkOutStr = searchParams.get("checkOut");
    const recaptchaToken = searchParams.get("recaptchaToken");

    // Verify Turnstile token using Turnstile Secret Key
    const MATCHING_SECRET = "0x4AAAAAAD4ZhZGcg_h0waOkm2Flb8GHSwQ";
    let turnstileSecret = process.env.TURNSTILE_SECRET_KEY || process.env.RECAPTCHA_SECRET_KEY || MATCHING_SECRET;
    if (turnstileSecret.startsWith("0x4AAAAAACHm")) {
      turnstileSecret = MATCHING_SECRET;
    }

    if (turnstileSecret) {
      if (!recaptchaToken) {
        return corsResponse(NextResponse.json({ success: false, error: "Please complete the verification challenge." }, { status: 400 }));
      }
      
      const verifyUrl = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
      let verifyRes = await fetch(verifyUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          secret: turnstileSecret,
          response: recaptchaToken
        }).toString()
      });
      let verifyData = await verifyRes.json();

      // If the environment key failed due to invalid secret, fallback to matching secret
      if (!verifyData.success && verifyData["error-codes"]?.includes("invalid-input-secret") && turnstileSecret !== MATCHING_SECRET) {
        verifyRes = await fetch(verifyUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded"
          },
          body: new URLSearchParams({
            secret: MATCHING_SECRET,
            response: recaptchaToken
          }).toString()
        });
        verifyData = await verifyRes.json();
      }

      if (!verifyData.success) {
        console.error("Turnstile verification failed:", verifyData);
        return corsResponse(NextResponse.json({ 
          success: false, 
          error: "Verification failed. Please try again."
        }, { status: 400 }));
      }
    }

    if (!checkInStr || !checkOutStr) {
      return corsResponse(NextResponse.json({ success: false, error: "Missing checkIn or checkOut dates" }, { status: 400 }));
    }

    const checkIn = new Date(checkInStr.split("T")[0] + "T00:00:00.000Z");
    const checkOut = new Date(checkOutStr.split("T")[0] + "T00:00:00.000Z");

    if (isNaN(checkIn.getTime()) || isNaN(checkOut.getTime())) {
      return corsResponse(NextResponse.json({ success: false, error: "Invalid date format" }, { status: 400 }));
    }

    if (checkIn >= checkOut) {
      return corsResponse(NextResponse.json({ success: false, error: "Check-out date must be after check-in" }, { status: 400 }));
    }

    // Enforce 3-month rolling booking window limit
    const maxFutureDate = new Date();
    maxFutureDate.setUTCMonth(maxFutureDate.getUTCMonth() + 3);
    maxFutureDate.setUTCHours(23, 59, 59, 999);
    if (checkIn > maxFutureDate) {
      return corsResponse(NextResponse.json({ success: false, error: "Bookings are only allowed within the next 3 months." }, { status: 400 }));
    }

    // 1. Compute live availability including active bookings, unexpired payment holds,
    //    blocked dates, and room restrictions.
    const totalCapacities: { [key: string]: number } = { ...TOTAL_CAPACITIES };
    const {
      bookedCounts,
      heldCounts,
      restrictionBlockedCounts,
      remainingByType,
    } = await computeLiveInventory({ checkIn, checkOut });

    // 4. Room Configuration Details - Dynamically queried from MongoDB with seasonal overrides
    const dbPrices = await prisma.roomPrice.findMany({});
    const seasonalPrices = await prisma.seasonalPrice.findMany({
      where: {
        startDate: { lte: checkOut },
        endDate: { gte: checkIn }
      }
    });

    const getAverageNightlyRate = (roomType: string, subtype: string, defaultVal: number) => {
      const stdPriceMatch = dbPrices.find(p => p.roomType === roomType && p.subtype === subtype);
      const standardRate = stdPriceMatch ? stdPriceMatch.price : defaultVal;

      const numNights = Math.max(1, Math.round((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24)));
      let totalRateSum = 0;

      for (let i = 0; i < numNights; i++) {
        const nightDate = new Date(checkIn.getTime() + i * 24 * 60 * 60 * 1000);
        const override = seasonalPrices.find(p => 
          p.roomType === roomType && 
          p.subtype === subtype && 
          p.startDate <= nightDate && 
          p.endDate >= nightDate
        );
        totalRateSum += override ? override.price : standardRate;
      }

      return Math.round(totalRateSum / numNights);
    };

    const getDbPrice = (roomType: string, subtype: string, defaultVal: number) => {
      return getAverageNightlyRate(roomType, subtype, defaultVal);
    };

    const roomTypesMetadata = [
      {
        id: "Standard",
        name: "Standard Room",
        maxPersons: 2,
        subtypes: [
          { name: "AC Room", code: "AC", price: getDbPrice("Standard", "AC", 1500) },
          { name: "Non-AC Room", code: "Non-AC", price: getDbPrice("Standard", "Non-AC", 1200) }
        ]
      },
      {
        id: "Deluxe",
        name: "Deluxe Room",
        maxPersons: 5,
        subtypes: [
          { name: "AC Room", code: "AC", price: getDbPrice("Deluxe", "AC", 1700) },
          { name: "Non-AC Room", code: "Non-AC", price: getDbPrice("Deluxe", "Non-AC", 1400) }
        ]
      },
      {
        id: "Super Deluxe",
        name: "Super Deluxe Room",
        maxPersons: 5,
        subtypes: [
          { name: "AC Room", code: "AC", price: getDbPrice("Super Deluxe", "AC", 1900) },
          { name: "Non-AC Room", code: "Non-AC", price: getDbPrice("Super Deluxe", "Non-AC", 1600) }
        ]
      },
      {
        id: "Suite",
        name: "Suite Room",
        maxPersons: 5,
        subtypes: [
          { name: "AC Room", code: "AC", price: getDbPrice("Suite", "AC", 3000) }
        ]
      }
    ];

    // Calculate dynamic availability
    const roomsAvailability = roomTypesMetadata.map((room) => {
      const restrictionBlock = restrictionBlockedCounts[room.id] || 0;
      const effectiveCapacity = Math.max(0, totalCapacities[room.id] - restrictionBlock);
      const available = remainingByType[room.id] ?? 0;

      return {
        ...room,
        totalCapacity: totalCapacities[room.id],
        bookedCount: bookedCounts[room.id] || 0,
        heldCount: heldCounts[room.id] || 0,
        restrictedCount: restrictionBlock,
        effectiveCapacity,
        availableCount: Math.max(0, available)
      };
    });

    const totalAvailableRooms = roomsAvailability.reduce((sum, r) => sum + r.availableCount, 0);

    return corsResponse(NextResponse.json({
      success: true,
      available: totalAvailableRooms > 0,
      checkIn: checkIn.toISOString(),
      checkOut: checkOut.toISOString(),
      rooms: roomsAvailability,
    }));
  } catch (err: any) {
    return corsResponse(NextResponse.json({ success: false, error: err.message }, { status: 500 }));
  }
}
