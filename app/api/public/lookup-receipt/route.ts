import { NextResponse } from "next/server";
import { connectToDatabase, prisma } from "@/lib/db";
import { corsResponse, handleOptions } from "@/lib/cors";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export async function OPTIONS(request: Request) {
  return handleOptions(request);
}

/**
 * Parses a date of birth string in dd-m-yyyy (or dd/mm/yyyy, yyyy-mm-dd) format
 * and returns normalized variants for matching against stored `dob` values.
 */
function parseDobInput(raw: string): {
  valid: boolean;
  isoDate: string; // YYYY-MM-DD
  variants: string[];
} {
  const trimmed = raw.trim();
  // Match d-m-yyyy, dd-mm-yyyy, d/m/yyyy, dd/mm/yyyy
  const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  let day = 0;
  let month = 0;
  let year = 0;

  if (dmyMatch) {
    day = parseInt(dmyMatch[1], 10);
    month = parseInt(dmyMatch[2], 10);
    year = parseInt(dmyMatch[3], 10);
  } else {
    // Also tolerate YYYY-MM-DD
    const ymdMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (!ymdMatch) {
      return { valid: false, isoDate: "", variants: [] };
    }
    year = parseInt(ymdMatch[1], 10);
    month = parseInt(ymdMatch[2], 10);
    day = parseInt(ymdMatch[3], 10);
  }

  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return { valid: false, isoDate: "", variants: [] };
  }

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    return { valid: false, isoDate: "", variants: [] };
  }

  const dd = String(day).padStart(2, "0");
  const mm = String(month).padStart(2, "0");
  const isoDate = `${year}-${mm}-${dd}`;

  const variants = Array.from(
    new Set([
      isoDate,
      `${day}-${month}-${year}`,
      `${dd}-${mm}-${year}`,
      `${day}/${month}/${year}`,
      `${dd}/${mm}/${year}`,
    ])
  );

  return { valid: true, isoDate, variants };
}

function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length > 10) {
    return digits.slice(-10);
  }
  return digits;
}

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(`lookup-receipt:${clientIp}`, 20, 60_000);
    if (!rate.allowed) {
      return corsResponse(
        NextResponse.json(
          {
            success: false,
            error: `Too many requests. Please try again in ${rate.retryAfterSeconds} seconds.`,
          },
          { status: 429 }
        ),
        request
      );
    }

    const body = await request.json().catch(() => ({}));
    const rawPhone = typeof body.phone === "string" ? body.phone.trim() : "";
    const rawDob = typeof body.dob === "string" ? body.dob.trim() : "";

    if (!rawPhone && !rawDob) {
      return corsResponse(
        NextResponse.json(
          {
            success: false,
            error: "Please enter your mobile number or date of birth (DD-M-YYYY).",
          },
          { status: 400 }
        ),
        request
      );
    }

    let normalizedPhone = "";
    if (rawPhone) {
      normalizedPhone = normalizePhoneDigits(rawPhone);
      if (normalizedPhone.length < 10) {
        return corsResponse(
          NextResponse.json(
            {
              success: false,
              error: "Please enter a valid 10-digit mobile number.",
            },
            { status: 400 }
          ),
          request
        );
      }
    }

    let parsedDob: ReturnType<typeof parseDobInput> | null = null;
    if (rawDob) {
      parsedDob = parseDobInput(rawDob);
      if (!parsedDob.valid) {
        return corsResponse(
          NextResponse.json(
            {
              success: false,
              error: "Please enter a valid Date of Birth in DD-M-YYYY format (e.g. 15-8-1995).",
            },
            { status: 400 }
          ),
          request
        );
      }
    }

    await connectToDatabase();

    // Build initial DB query to narrow down candidates efficiently
    const whereClauses: any[] = [{ bookingStatus: { not: "Cancelled" } }];

    if (parsedDob && !normalizedPhone) {
      whereClauses.push({ dob: { in: parsedDob.variants } });
    } else if (normalizedPhone) {
      // Match last 4 digits as a broad DB filter, then verify exact 10-digit normalized match in JS
      const last4 = normalizedPhone.slice(-4);
      whereClauses.push({
        OR: [
          { phone: { contains: last4 } },
          { contact: { contains: last4 } },
        ],
      });
    }

    const candidates = await prisma.booking.findMany({
      where: { AND: whereClauses },
      orderBy: [{ checkIn: "desc" }, { createdAt: "desc" }],
      take: 100,
    });

    const matched = candidates.filter((b: any) => {
      const phoneOk = !normalizedPhone
        ? true
        : normalizePhoneDigits(b.phone || b.contact || "") === normalizedPhone;

      const dobOk = !parsedDob
        ? true
        : Boolean(b.dob && parsedDob.variants.includes(String(b.dob).trim()));

      return phoneOk && dobOk;
    });

    if (matched.length === 0) {
      return corsResponse(
        NextResponse.json(
          {
            success: false,
            error: "No booking found matching the provided details.",
          },
          { status: 404 }
        ),
        request
      );
    }

    const receipts = matched.slice(0, 10).map((b: any) => {
      const checkInDate = b.checkIn || b.check_in || b.createdAt || new Date();
      const checkOutDate = b.checkOut || b.check_out || checkInDate;

      const rooms =
        Array.isArray(b.rooms) && b.rooms.length > 0
          ? b.rooms
          : [
              {
                roomType: b.roomType || b.room_type || "Room",
                selectedSubtype: b.selectedSubtype || "Standard",
                quantity: 1,
                guests: 2,
                extraMattress: false,
                pricePerNight: b.totalAmount || 0,
              },
            ];

      return {
        id: b.id,
        bookingId: b.bookingId || `HD-${String(b.id).slice(-6).toUpperCase()}`,
        guestName: b.guestName || b.guest_name || "Guest",
        phone: b.phone || b.contact || "N/A",
        dob: b.dob || "N/A",
        checkIn: checkInDate,
        checkOut: checkOutDate,
        rooms,
        roomType: b.roomType || b.room_type || "",
        selectedSubtype: b.selectedSubtype || "",
        totalAmount: Number(b.totalAmount || 0),
        paidAmount: Number(b.paidAmount || 0),
        dueAmount: Number(b.dueAmount || 0),
        paymentStatus: b.paymentStatus || "Confirmed",
        bookingStatus: b.bookingStatus || "Confirmed",
        createdAt: b.createdAt || b.timestamp || new Date(),
      };
    });

    return corsResponse(
      NextResponse.json({
        success: true,
        bookings: receipts,
      }),
      request
    );
  } catch (err: any) {
    console.error("Error in lookup-receipt:", err);
    return corsResponse(
      NextResponse.json(
        { success: false, error: err.message || "Failed to look up booking receipt" },
        { status: 500 }
      ),
      request
    );
  }
}
