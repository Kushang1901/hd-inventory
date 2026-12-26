import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { connectToDatabase, prisma } from "@/lib/db";
import { verifyToken } from "@/lib/auth";
import {
  CANONICAL_ROOM_TYPES,
  TOTAL_CAPACITIES,
  normalizeRoomType,
} from "@/lib/roomTypes";

async function isAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_session");
  if (!token || !token.value) return false;
  const payload = verifyToken(token.value);
  return payload && payload.role === "admin";
}

const DAY_MS = 24 * 60 * 60 * 1000;

function toUtcDateKey(d: Date): string {
  return d.toISOString().split("T")[0];
}

function parseUtcDay(val: Date | string | null | undefined): Date | null {
  if (!val) return null;
  const d = typeof val === "string" ? new Date(val) : val;
  if (isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function formatShortLabel(dateKey: string): string {
  const d = new Date(`${dateKey}T00:00:00.000Z`);
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function extractBookingRooms(booking: any): Array<{
  roomType: string;
  subtype: string;
  quantity: number;
  pricePerNight: number;
  guests: number;
}> {
  if (Array.isArray(booking?.rooms) && booking.rooms.length > 0) {
    return booking.rooms.map((r: any) => {
      const canonical = normalizeRoomType(r?.roomType) || "Deluxe";
      const rawSub = String(r?.selectedSubtype || "");
      const subtype =
        rawSub.includes("Non-AC") || rawSub.toLowerCase().includes("non ac")
          ? "Non-AC"
          : "AC";
      return {
        roomType: canonical,
        subtype,
        quantity: Number(r?.quantity) || 1,
        pricePerNight: Number(r?.pricePerNight) || 0,
        guests: Number(r?.guests) || 1,
      };
    });
  }

  const rawType = String(booking?.roomType || booking?.room_type || "");
  if (!rawType.trim()) return [];
  const rawSub = String(booking?.selectedSubtype || "");
  const fallbackSub =
    rawSub.includes("Non-AC") || rawSub.toLowerCase().includes("non ac")
      ? "Non-AC"
      : "AC";

  return rawType.split(",").map((part) => {
    const trimmed = part.trim();
    const qtyMatch = trimmed.match(/^(\d+)\s*x\s*(.+)$/i);
    const qty = qtyMatch ? Number(qtyMatch[1]) || 1 : 1;
    const type = normalizeRoomType(qtyMatch ? qtyMatch[2] : trimmed) || "Deluxe";
    return {
      roomType: type,
      subtype: fallbackSub,
      quantity: qty,
      pricePerNight: 0,
      guests: 2,
    };
  });
}

function getStartOfTodayISTUtc(): Date {
  const istDateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return new Date(`${istDateStr}T00:00:00.000Z`);
}

export async function GET(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const rangeParam = searchParams.get("range") || "30d";
    const roomTypeFilter = searchParams.get("roomType") || "All";

    const todayUtc = getStartOfTodayISTUtc();

    let rangeDays: number | null = 30;
    if (rangeParam === "7d") rangeDays = 7;
    else if (rangeParam === "30d") rangeDays = 30;
    else if (rangeParam === "90d") rangeDays = 90;
    else if (rangeParam === "365d") rangeDays = 365;
    else if (rangeParam === "all") rangeDays = null;

    const rangeStart = rangeDays
      ? new Date(todayUtc.getTime() - (rangeDays - 1) * DAY_MS)
      : null;

    const [allBookings, blockedDates, restrictions] = await Promise.all([
      prisma.booking.findMany({ orderBy: { checkIn: "asc" } }),
      prisma.blockedDate.findMany(),
      prisma.roomRestriction.findMany(),
    ]);

    const matchesRoomFilter = (booking: any): boolean => {
      if (roomTypeFilter === "All") return true;
      const rooms = extractBookingRooms(booking);
      return rooms.some((r) => r.roomType === roomTypeFilter);
    };

    const filteredBookings = allBookings.filter((b: any) => {
      if (!matchesRoomFilter(b)) return false;
      if (!rangeStart) return true;
      const checkIn = parseUtcDay(b.checkIn || b.check_in);
      const created = parseUtcDay(b.createdAt || b.timestamp);
      const refDate = checkIn || created;
      if (!refDate) return false;
      return refDate >= rangeStart;
    });

    const totalCapacity =
      roomTypeFilter === "All"
        ? Object.values(TOTAL_CAPACITIES).reduce((sum, n) => sum + n, 0)
        : TOTAL_CAPACITIES[roomTypeFilter as keyof typeof TOTAL_CAPACITIES] || 43;

    // ─── KPIs ───
    let totalRevenue = 0;
    let collectedRevenue = 0;
    let outstandingDue = 0;
    let cancelledCount = 0;
    let activeBookingCount = 0;
    let totalNightsSum = 0;
    let totalRoomNights = 0;

    const statusCounts: Record<string, number> = {
      Confirmed: 0,
      "Checked In": 0,
      "Checked Out": 0,
      Cancelled: 0,
    };

    const paymentCounts: Record<string, number> = {
      "Fully Paid": 0,
      "Advance Paid": 0,
      Unpaid: 0,
    };

    const roomTypeStats: Record<
      string,
      { roomType: string; bookings: number; roomsBooked: number; revenue: number; acCount: number; nonAcCount: number }
    > = {};
    for (const rt of CANONICAL_ROOM_TYPES) {
      roomTypeStats[rt] = {
        roomType: rt,
        bookings: 0,
        roomsBooked: 0,
        revenue: 0,
        acCount: 0,
        nonAcCount: 0,
      };
    }

    let acRoomsTotal = 0;
    let nonAcRoomsTotal = 0;

    const weekdayCounts: number[] = [0, 0, 0, 0, 0, 0, 0]; // Sun..Sat

    const timelineMap = new Map<
      string,
      {
        date: string;
        label: string;
        revenue: number;
        collected: number;
        due: number;
        bookings: number;
        occupancyRooms: number;
      }
    >();

    const bucketDays = rangeDays ? Math.min(rangeDays, 90) : 30;
    const isMonthlyBucket = rangeParam === "365d" || rangeParam === "all";

    const getBucketKey = (d: Date): { key: string; label: string } => {
      if (isMonthlyBucket) {
        const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
        const label = d.toLocaleDateString("en-IN", {
          month: "short",
          year: "2-digit",
          timeZone: "UTC",
        });
        return { key, label };
      }
      const key = toUtcDateKey(d);
      return { key, label: formatShortLabel(key) };
    };

    // Pre-seed timeline buckets for clean continuous charts
    if (!isMonthlyBucket && rangeStart) {
      for (let i = 0; i < bucketDays; i++) {
        const d = new Date(rangeStart.getTime() + i * DAY_MS);
        const { key, label } = getBucketKey(d);
        timelineMap.set(key, {
          date: key,
          label,
          revenue: 0,
          collected: 0,
          due: 0,
          bookings: 0,
          occupancyRooms: 0,
        });
      }
    } else if (rangeParam === "365d") {
      for (let m = 11; m >= 0; m--) {
        const d = new Date(Date.UTC(todayUtc.getUTCFullYear(), todayUtc.getUTCMonth() - m, 1));
        const { key, label } = getBucketKey(d);
        timelineMap.set(key, {
          date: key,
          label,
          revenue: 0,
          collected: 0,
          due: 0,
          bookings: 0,
          occupancyRooms: 0,
        });
      }
    }

    for (const b of filteredBookings) {
      const status = b.bookingStatus || "Confirmed";
      if (statusCounts[status] !== undefined) {
        statusCounts[status] += 1;
      } else {
        statusCounts.Confirmed += 1;
      }

      if (status === "Cancelled") {
        cancelledCount += 1;
        continue;
      }

      activeBookingCount += 1;

      const amt = Number(b.totalAmount) || 0;
      const paid = Number(b.paidAmount) || 0;
      const due = Number(b.dueAmount) || 0;

      totalRevenue += amt;
      collectedRevenue += paid;
      outstandingDue += due;

      const payStatus = b.paymentStatus || (due === 0 && amt > 0 ? "Fully Paid" : paid > 0 ? "Advance Paid" : "Unpaid");
      if (paymentCounts[payStatus] !== undefined) {
        paymentCounts[payStatus] += 1;
      } else {
        paymentCounts.Unpaid += 1;
      }

      const checkIn = parseUtcDay(b.checkIn || b.check_in);
      const checkOut = parseUtcDay(b.checkOut || b.check_out);
      const nights =
        checkIn && checkOut && checkOut > checkIn
          ? Math.max(1, Math.round((checkOut.getTime() - checkIn.getTime()) / DAY_MS))
          : 1;
      totalNightsSum += nights;

      if (checkIn) {
        weekdayCounts[checkIn.getUTCDay()] += 1;
      }

      // Distribute booking to timeline bucket by checkIn (or createdAt)
      const bucketDate = checkIn || parseUtcDay(b.createdAt || b.timestamp);
      if (bucketDate) {
        const { key, label } = getBucketKey(bucketDate);
        const existing = timelineMap.get(key) || {
          date: key,
          label,
          revenue: 0,
          collected: 0,
          due: 0,
          bookings: 0,
          occupancyRooms: 0,
        };
        existing.revenue += amt;
        existing.collected += paid;
        existing.due += due;
        existing.bookings += 1;
        timelineMap.set(key, existing);
      }

      const rooms = extractBookingRooms(b);
      const totalRoomsInBooking = rooms.reduce((sum, r) => sum + r.quantity, 0) || 1;
      totalRoomNights += totalRoomsInBooking * nights;

      const seenTypes = new Set<string>();
      for (const r of rooms) {
        if (!roomTypeStats[r.roomType]) continue;
        if (!seenTypes.has(r.roomType)) {
          roomTypeStats[r.roomType].bookings += 1;
          seenTypes.add(r.roomType);
        }
        roomTypeStats[r.roomType].roomsBooked += r.quantity;
        const shareRevenue =
          r.pricePerNight > 0
            ? r.pricePerNight * nights * r.quantity
            : amt * (r.quantity / totalRoomsInBooking);
        roomTypeStats[r.roomType].revenue += Math.round(shareRevenue);

        if (r.subtype === "Non-AC") {
          roomTypeStats[r.roomType].nonAcCount += r.quantity;
          nonAcRoomsTotal += r.quantity;
        } else {
          roomTypeStats[r.roomType].acCount += r.quantity;
          acRoomsTotal += r.quantity;
        }
      }

      // Add daily occupancy counts for daily buckets
      if (!isMonthlyBucket && checkIn && checkOut) {
        for (let i = 0; i < nights; i++) {
          const nightDate = new Date(checkIn.getTime() + i * DAY_MS);
          const key = toUtcDateKey(nightDate);
          const bucket = timelineMap.get(key);
          if (bucket) {
            const matchingQty =
              roomTypeFilter === "All"
                ? totalRoomsInBooking
                : rooms
                    .filter((r) => r.roomType === roomTypeFilter)
                    .reduce((s, r) => s + r.quantity, 0);
            bucket.occupancyRooms += matchingQty;
          }
        }
      }
    }

    const timeline = Array.from(timelineMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((item) => ({
        ...item,
        revenue: Math.round(item.revenue),
        collected: Math.round(item.collected),
        due: Math.round(item.due),
        occupancyPct: isMonthlyBucket
          ? Math.min(100, Math.round((item.bookings / Math.max(1, totalCapacity)) * 100))
          : Math.min(100, Math.round((item.occupancyRooms / Math.max(1, totalCapacity)) * 100)),
      }));

    // ─── Upcoming 30-Day Occupancy Forecast ───
    const forecast: Array<{
      date: string;
      label: string;
      bookedRooms: number;
      availableRooms: number;
      blockedRooms: number;
      occupancyPct: number;
    }> = [];

    for (let i = 0; i < 30; i++) {
      const day = new Date(todayUtc.getTime() + i * DAY_MS);
      const dayEnd = new Date(day.getTime() + DAY_MS - 1);

      let bookedRooms = 0;
      for (const b of allBookings) {
        if (b.bookingStatus === "Cancelled") continue;
        const ci = parseUtcDay(b.checkIn || b.check_in);
        const co = parseUtcDay(b.checkOut || b.check_out);
        if (!ci || !co || !(ci <= day && co > day)) continue;
        const rooms = extractBookingRooms(b);
        for (const r of rooms) {
          if (roomTypeFilter === "All" || r.roomType === roomTypeFilter) {
            bookedRooms += r.quantity;
          }
        }
      }

      const isFullBlock = blockedDates.some(
        (bd: any) =>
          (bd.roomType === "All" || bd.roomType === roomTypeFilter) &&
          bd.startDate <= dayEnd &&
          bd.endDate >= day
      );

      let restricted = 0;
      if (isFullBlock) {
        restricted = totalCapacity;
      } else {
        const resByType: Record<string, number> = {};
        for (const r of restrictions) {
          const rt = normalizeRoomType(r.roomType) || r.roomType;
          if (roomTypeFilter !== "All" && rt !== roomTypeFilter) continue;
          if (r.startDate <= dayEnd && r.endDate >= day) {
            resByType[rt] = Math.max(resByType[rt] || 0, Number(r.blockedCount) || 0);
          }
        }
        restricted = Object.values(resByType).reduce((s, n) => s + n, 0);
      }

      const effectiveCap = Math.max(0, totalCapacity - restricted);
      const availableRooms = Math.max(0, effectiveCap - bookedRooms);
      const occupancyPct =
        totalCapacity > 0
          ? Math.min(100, Math.round((bookedRooms / totalCapacity) * 100))
          : 0;

      forecast.push({
        date: toUtcDateKey(day),
        label: formatShortLabel(toUtcDateKey(day)),
        bookedRooms,
        availableRooms,
        blockedRooms: restricted,
        occupancyPct,
      });
    }

    const daysForAvgOcc = rangeDays || 30;
    const avgOccupancyPct =
      totalCapacity > 0
        ? Math.min(100, Math.round((totalRoomNights / (totalCapacity * daysForAvgOcc)) * 100))
        : 0;

    const totalAllInRange = filteredBookings.length;
    const avgBookingValue =
      activeBookingCount > 0 ? Math.round(totalRevenue / activeBookingCount) : 0;
    const avgStayNights =
      activeBookingCount > 0
        ? Number((totalNightsSum / activeBookingCount).toFixed(1))
        : 0;
    const cancellationRatePct =
      totalAllInRange > 0
        ? Math.round((cancelledCount / totalAllInRange) * 100)
        : 0;

    const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const weekdayDemand = weekdayNames.map((day, idx) => ({
      day,
      checkIns: weekdayCounts[idx],
    }));

    return NextResponse.json({
      success: true,
      kpis: {
        totalRevenue: Math.round(totalRevenue),
        collectedRevenue: Math.round(collectedRevenue),
        outstandingDue: Math.round(outstandingDue),
        activeBookings: activeBookingCount,
        totalBookings: totalAllInRange,
        avgBookingValue,
        avgOccupancyPct,
        avgStayNights,
        cancellationRatePct,
        totalCapacity,
      },
      timeline,
      forecast,
      statusBreakdown: [
        { name: "Confirmed", value: statusCounts.Confirmed, fill: "#1D4ED8" },
        { name: "Checked In", value: statusCounts["Checked In"], fill: "#059669" },
        { name: "Checked Out", value: statusCounts["Checked Out"], fill: "#64748B" },
        { name: "Cancelled", value: statusCounts.Cancelled, fill: "#DC2626" },
      ],
      paymentBreakdown: [
        { name: "Fully Paid", value: paymentCounts["Fully Paid"], fill: "#059669" },
        { name: "Advance Paid", value: paymentCounts["Advance Paid"], fill: "#D97706" },
        { name: "Unpaid", value: paymentCounts.Unpaid, fill: "#DC2626" },
      ],
      roomTypeBreakdown: Object.values(roomTypeStats),
      subtypeBreakdown: [
        { name: "AC Rooms", value: acRoomsTotal, fill: "#1E3A8A" },
        { name: "Non-AC Rooms", value: nonAcRoomsTotal, fill: "#F59E0B" },
      ],
      weekdayDemand,
      isMonthlyBucket,
    });
  } catch (err: any) {
    console.error("Graphs API error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to load analytics" },
      { status: 500 }
    );
  }
}
