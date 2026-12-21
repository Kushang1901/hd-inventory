"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  TOTAL_CAPACITIES,
  createEmptyBookedCounts,
  accumulateBookingRoomCounts,
  computeRestrictionBlockedCounts,
  normalizeRoomType,
} from "@/lib/roomTypes";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Layers,
  User,
  Phone,
  AlertTriangle,
  CheckCircle2,
  Lock,
  DoorOpen,
  X,
  Sparkles,
} from "lucide-react";

const INDIAN_HOLIDAYS: { [key: number]: { date: number; name: string; type: "Gazetted" | "Restricted" | "Festival" }[] } = {
  0: [
    { date: 14, name: "Makar Sankranti / Pongal", type: "Festival" },
    { date: 26, name: "Republic Day", type: "Gazetted" },
  ],
  1: [
    { date: 15, name: "Maha Shivratri", type: "Festival" },
    { date: 21, name: "Vasant Panchami", type: "Festival" },
  ],
  2: [
    { date: 3, name: "Holi (Dhulandi)", type: "Gazetted" },
    { date: 19, name: "Chaitra Navratri Starts", type: "Festival" },
    { date: 27, name: "Rama Navami", type: "Festival" },
    { date: 30, name: "Mahavir Jayanti", type: "Restricted" },
  ],
  3: [
    { date: 3, name: "Good Friday", type: "Gazetted" },
    { date: 14, name: "Dr. B.R. Ambedkar Jayanti", type: "Restricted" },
    { date: 18, name: "Parashurama Jayanti / Akshaya Tritiya", type: "Festival" },
  ],
  4: [{ date: 1, name: "Buddha Purnima", type: "Gazetted" }],
  5: [{ date: 16, name: "Kabir Jayanti", type: "Restricted" }],
  6: [
    { date: 15, name: "Muharram", type: "Gazetted" },
    { date: 26, name: "Ashadhi Ekadashi", type: "Festival" },
  ],
  7: [
    { date: 15, name: "Independence Day", type: "Gazetted" },
    { date: 27, name: "Raksha Bandhan", type: "Festival" },
    { date: 31, name: "Sri Krishna Janmashtami", type: "Festival" },
  ],
  8: [
    { date: 4, name: "Ganesh Chaturthi", type: "Festival" },
    { date: 5, name: "Teachers' Day", type: "Restricted" },
    { date: 15, name: "Milad un-Nabi", type: "Gazetted" },
  ],
  9: [
    { date: 2, name: "Mahatma Gandhi Jayanti", type: "Gazetted" },
    { date: 19, name: "Durga Ashtami", type: "Festival" },
    { date: 20, name: "Maha Navami / Dussehra", type: "Gazetted" },
  ],
  10: [
    { date: 8, name: "Diwali / Deepavali", type: "Gazetted" },
    { date: 9, name: "Govardhan Puja", type: "Festival" },
    { date: 10, name: "Bhai Dooj", type: "Festival" },
    { date: 24, name: "Guru Nanak Jayanti", type: "Gazetted" },
  ],
  11: [{ date: 25, name: "Christmas Day", type: "Gazetted" }],
};

export default function CalendarDashboard() {
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<any[]>([]);
  const [blockedDates, setBlockedDates] = useState<any[]>([]);
  const [roomRestrictions, setRoomRestrictions] = useState<any[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [holidayCache, setHolidayCache] = useState<{ [key: string]: any }>({});
  const [currentHolidays, setCurrentHolidays] = useState<any[]>([]);

  const totalCapacities: { [key: string]: number } = { ...TOTAL_CAPACITIES };

  const [roomRates, setRoomRates] = useState<any>({
    Standard: [{ name: "AC Room", price: 1500 }, { name: "Non-AC Room", price: 1200 }],
    Deluxe: [{ name: "AC Room", price: 1700 }, { name: "Non-AC Room", price: 1400 }],
    "Super Deluxe": [{ name: "AC Room", price: 1900 }, { name: "Non-AC Room", price: 1600 }],
    Suite: [{ name: "AC Room", price: 3000 }],
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [bookingsRes, blocksRes, pricesRes, restrictionsRes] = await Promise.all([
          fetch("/api/bookings"),
          fetch("/api/blocked-dates"),
          fetch("/api/room-prices"),
          fetch("/api/room-restrictions"),
        ]);

        const bookingsData = await bookingsRes.json();
        const blocksData = await blocksRes.json();
        const pricesData = await pricesRes.json();
        const restrictionsData = await restrictionsRes.json();

        if (bookingsData.success) setBookings(bookingsData.data || []);
        if (blocksData.success) setBlockedDates(blocksData.data || []);
        if (restrictionsData.success) setRoomRestrictions(restrictionsData.data || []);
        if (pricesData.success && Array.isArray(pricesData.prices)) {
          const formatted: any = {
            Standard: [{ name: "AC Room", price: 1500 }, { name: "Non-AC Room", price: 1200 }],
            Deluxe: [{ name: "AC Room", price: 1700 }, { name: "Non-AC Room", price: 1400 }],
            "Super Deluxe": [{ name: "AC Room", price: 1900 }, { name: "Non-AC Room", price: 1600 }],
            Suite: [{ name: "AC Room", price: 3000 }],
          };
          pricesData.prices.forEach((item: any) => {
            const { roomType, subtype, price } = item;
            if (formatted[roomType]) {
              const subIndex = formatted[roomType].findIndex((s: any) => s.name.startsWith(subtype));
              if (subIndex > -1) formatted[roomType][subIndex].price = price;
              else if (subtype === "AC") formatted[roomType][0].price = price;
            }
          });
          setRoomRates(formatted);
        }
      } catch (err) {
        console.error("Failed to load calendar data", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    const fetchHolidays = async () => {
      const yearStr = currentMonth.getFullYear();
      if (holidayCache[yearStr]) {
        setCurrentHolidays(holidayCache[yearStr][currentMonth.getMonth()] || []);
        return;
      }
      try {
        const res = await fetch(`https://date.nager.at/api/v3/publicholidays/${yearStr}/IN`);
        if (!res.ok) throw new Error("Failed to fetch holidays");
        const data = await res.json();

        const formatted: { [key: number]: any[] } = {};
        data.forEach((h: any) => {
          const dateObj = new Date(h.date);
          const m = dateObj.getUTCMonth();
          const d = dateObj.getUTCDate();
          if (!formatted[m]) formatted[m] = [];

          let holidayType: "Gazetted" | "Restricted" | "Festival" = "Gazetted";
          const nameLower = h.name.toLowerCase();
          if (
            nameLower.includes("maha shivratri") ||
            nameLower.includes("holi") ||
            nameLower.includes("janmashtami") ||
            nameLower.includes("diwali") ||
            nameLower.includes("dussehra") ||
            nameLower.includes("ram navami")
          ) {
            holidayType = "Festival";
          } else if (h.types && h.types.includes("Optional")) {
            holidayType = "Restricted";
          }

          formatted[m].push({ date: d, name: h.localName || h.name, type: holidayType });
        });

        for (const m in formatted) {
          formatted[m].sort((a, b) => a.date - b.date);
        }

        setHolidayCache((prev) => ({ ...prev, [yearStr]: formatted }));
        setCurrentHolidays(formatted[currentMonth.getMonth()] || []);
      } catch {
        setCurrentHolidays(INDIAN_HOLIDAYS[currentMonth.getMonth()] || []);
      }
    };
    fetchHolidays();
  }, [currentMonth, holidayCache]);

  const normalizeLocalDate = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());

  const normalizeDbDate = (d: string | Date) => {
    const date = new Date(d);
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  };

  const getDateStats = (date: Date) => {
    const targetTime = normalizeLocalDate(date);

    const dailyBookings = bookings.filter((b) => {
      if (b.bookingStatus === "Cancelled") return false;
      const checkInTime = normalizeDbDate(b.checkIn);
      const checkOutTime = normalizeDbDate(b.checkOut);
      return targetTime >= checkInTime && targetTime < checkOutTime;
    });

    const dailyBlocks = blockedDates.filter((block) => {
      const startTime = normalizeDbDate(block.startDate);
      const endTime = normalizeDbDate(block.endDate);
      return targetTime >= startTime && targetTime <= endTime;
    });

    const isHotelFullyBlocked = dailyBlocks.some((block) => block.roomType === "All");
    const blockedTypes = new Set(
      dailyBlocks
        .filter((block) => block.roomType !== "All")
        .map((block) => normalizeRoomType(block.roomType) || block.roomType)
    );

    const bookedCounts: { [key: string]: number } = createEmptyBookedCounts();
    dailyBookings.forEach((b: any) => accumulateBookingRoomCounts(b, bookedCounts));

    const dailyRestrictions = roomRestrictions.filter((r) => {
      const startTime = normalizeDbDate(r.startDate);
      const endTime = normalizeDbDate(r.endDate);
      return targetTime >= startTime && targetTime <= endTime;
    });
    const restrictionBlockedCounts = computeRestrictionBlockedCounts(dailyRestrictions);

    const rooms = Object.keys(totalCapacities).map((type) => {
      const capacity = totalCapacities[type];
      const restricted = restrictionBlockedCounts[type] || 0;
      const effectiveCapacity = Math.max(0, capacity - restricted);
      const booked = bookedCounts[type] || 0;
      const isBlocked = isHotelFullyBlocked || blockedTypes.has(type);
      const available = isBlocked ? 0 : Math.max(0, effectiveCapacity - booked);

      return {
        roomType: type,
        totalCapacity: capacity,
        restrictedCount: restricted,
        effectiveCapacity,
        bookedCount: booked,
        availableCount: available,
        isBlocked,
        blockReason: isBlocked
          ? (isHotelFullyBlocked
              ? dailyBlocks.find((b) => b.roomType === "All")?.reason
              : dailyBlocks.find((b) => (normalizeRoomType(b.roomType) || b.roomType) === type)?.reason) || "Blocked"
          : null,
      };
    });

    const totalRooms = Object.values(totalCapacities).reduce((sum, c) => sum + c, 0);
    const totalBooked = Object.values(bookedCounts).reduce((sum, b) => sum + b, 0);
    const totalRestricted = Object.values(restrictionBlockedCounts).reduce((sum, r) => sum + r, 0);
    const totalBlockedCount = rooms.filter((r) => r.isBlocked).length;
    const totalAvailableAll = rooms.reduce((sum, r) => sum + r.availableCount, 0);

    let dayStatus = "Available";
    if (isHotelFullyBlocked) dayStatus = "Fully Blocked";
    else if (totalAvailableAll === 0) dayStatus = "Sold Out";
    else if (totalBooked > 0 || totalRestricted > 0 || totalBlockedCount > 0) dayStatus = "Partially Booked";

    return {
      rooms,
      bookings: dailyBookings,
      blocks: dailyBlocks,
      status: dayStatus,
      totalBooked,
      totalRooms,
      isBlocked: isHotelFullyBlocked,
    };
  };

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  const firstDayIndex = new Date(year, month, 1).getDay();
  const numberOfDays = new Date(year, month + 1, 0).getDate();
  const prevMonthNumberOfDays = new Date(year, month, 0).getDate();

  const daysGrid: Date[] = [];
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    daysGrid.push(new Date(year, month - 1, prevMonthNumberOfDays - i));
  }
  for (let i = 1; i <= numberOfDays; i++) {
    daysGrid.push(new Date(year, month, i));
  }
  const remainingSlots = 42 - daysGrid.length;
  for (let i = 1; i <= remainingSlots; i++) {
    daysGrid.push(new Date(year, month + 1, i));
  }

  const todayRef = new Date();
  const todayMidnight = new Date(todayRef.getFullYear(), todayRef.getMonth(), todayRef.getDate()).getTime();
  const isAtMinMonth = year === todayRef.getFullYear() && month === todayRef.getMonth();

  const isPastDate = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() < todayMidnight;

  const handlePrevMonth = () => {
    if (isAtMinMonth) return;
    setCurrentMonth(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(year, month + 1, 1));
  };

  const isToday = (date: Date) =>
    date.getDate() === todayRef.getDate() &&
    date.getMonth() === todayRef.getMonth() &&
    date.getFullYear() === todayRef.getFullYear();

  const isSelected = (date: Date) =>
    date.getDate() === selectedDate.getDate() &&
    date.getMonth() === selectedDate.getMonth() &&
    date.getFullYear() === selectedDate.getFullYear();

  // Month Snapshot KPI counts (active/upcoming days only)
  const monthSummary = useMemo(() => {
    let open = 0;
    let partial = 0;
    let locked = 0;
    for (let day = 1; day <= numberOfDays; day++) {
      const d = new Date(year, month, day);
      if (isPastDate(d)) continue;
      const s = getDateStats(d).status;
      if (s === "Available") open += 1;
      else if (s === "Partially Booked") partial += 1;
      else locked += 1;
    }
    return { open, partial, locked, holidays: currentHolidays.length };
  }, [year, month, numberOfDays, bookings, blockedDates, roomRestrictions, currentHolidays]);

  const selectedDateStats = getDateStats(selectedDate);

  return (
    <div className="space-y-6 animate-fadeIn text-sm text-slate-700">
      {/* ── Command Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1
            className="text-2xl md:text-3xl font-bold flex items-center gap-2.5"
            style={{
              fontFamily: "Georgia, serif",
              background: "linear-gradient(135deg, #0D1B4A, #1D4ED8)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            <CalendarIcon className="h-6 w-6 shrink-0" style={{ color: "#DC2626" }} />
            <span>Availability Calendar</span>
          </h1>
          <p className="text-xs md:text-sm text-slate-500 mt-0.5">
            Monitor live room availability, blocks, and reservations across current & future months.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-28">
          <div
            className="relative mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-transparent"
            style={{ borderTopColor: "#DC2626", borderRightColor: "#1D4ED8" }}
          />
          <p className="text-slate-400 text-xs">Compiling occupancy calendar...</p>
        </div>
      ) : (
        <>
          {/* ── Month Snapshot KPI Strip ── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div
              className="rounded-2xl p-4 bg-white border flex items-center justify-between"
              style={{ borderColor: "rgba(5,150,105,0.16)", boxShadow: "0 4px 18px rgba(13,27,74,0.04)" }}
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Open Days</p>
                <p className="text-2xl font-bold mt-1 text-emerald-600" style={{ fontFamily: "Georgia, serif" }}>
                  {monthSummary.open}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </div>

            <div
              className="rounded-2xl p-4 bg-white border flex items-center justify-between"
              style={{ borderColor: "rgba(217,119,6,0.16)", boxShadow: "0 4px 18px rgba(13,27,74,0.04)" }}
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Partially Booked</p>
                <p className="text-2xl font-bold mt-1 text-amber-600" style={{ fontFamily: "Georgia, serif" }}>
                  {monthSummary.partial}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <CalendarIcon className="h-5 w-5" />
              </div>
            </div>

            <div
              className="rounded-2xl p-4 bg-white border flex items-center justify-between"
              style={{ borderColor: "rgba(220,38,38,0.16)", boxShadow: "0 4px 18px rgba(13,27,74,0.04)" }}
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Blocked / Full</p>
                <p className="text-2xl font-bold mt-1 text-red-600" style={{ fontFamily: "Georgia, serif" }}>
                  {monthSummary.locked}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
                <Lock className="h-5 w-5" />
              </div>
            </div>

            <div
              className="rounded-2xl p-4 bg-white border flex items-center justify-between"
              style={{ borderColor: "rgba(29,78,216,0.14)", boxShadow: "0 4px 18px rgba(13,27,74,0.04)" }}
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Holidays</p>
                <p className="text-2xl font-bold mt-1 text-blue-700" style={{ fontFamily: "Georgia, serif" }}>
                  {monthSummary.holidays}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                <Sparkles className="h-5 w-5" />
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3 items-start">
            {/* ── Main Calendar Grid ── */}
            <div className="lg:col-span-2 space-y-5">
              <div
                className="rounded-2xl p-5 sm:p-6 space-y-5 bg-white"
                style={{
                  border: "1px solid rgba(29,78,216,0.1)",
                  boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
                }}
              >
                {/* Month Navigation */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <h2
                    className="text-lg sm:text-xl font-bold text-slate-800 flex items-center gap-2"
                    style={{ fontFamily: "Georgia, serif" }}
                  >
                    <span>{currentMonth.toLocaleString("default", { month: "long" })}</span>
                    <span className="font-mono font-bold" style={{ color: "#1D4ED8" }}>
                      {year}
                    </span>
                  </h2>
                  <div className="flex gap-1.5">
                    <button
                      onClick={handlePrevMonth}
                      disabled={isAtMinMonth}
                      title={isAtMinMonth ? "Past months cannot be viewed" : "Previous month"}
                      className={`p-2 border border-slate-200 bg-slate-50 rounded-xl text-slate-600 transition ${
                        isAtMinMonth ? "opacity-35 cursor-not-allowed" : "hover:bg-slate-100 cursor-pointer"
                      }`}
                      type="button"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => {
                        const now = new Date();
                        setCurrentMonth(now);
                        setSelectedDate(now);
                      }}
                      className="px-3.5 py-1.5 border border-slate-200 bg-slate-50 text-xs font-bold rounded-xl hover:bg-slate-100 text-slate-700 transition cursor-pointer"
                      type="button"
                    >
                      Today
                    </button>
                    <button
                      onClick={handleNextMonth}
                      className="p-2 border border-slate-200 bg-slate-50 rounded-xl hover:bg-slate-100 text-slate-600 transition cursor-pointer"
                      type="button"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Weekday Headers */}
                <div className="grid grid-cols-7 gap-1.5 text-center font-bold text-slate-400 text-[10px] uppercase tracking-wider">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>

                {/* Day Cells */}
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {daysGrid.map((date, idx) => {
                    const isCurrentMonth = date.getMonth() === month;
                    const isPast = isCurrentMonth && isPastDate(date);
                    const dayStats = getDateStats(date);
                    const daySelected = isSelected(date) && !isPast;
                    const dayToday = isToday(date);

                    let statusBorder = "border-slate-100";
                    let statusLabel = "";
                    let dotColor = "bg-slate-400";

                    if (isCurrentMonth) {
                      if (isPast) {
                        statusBorder = "border-slate-200/80 bg-slate-50/90";
                      } else if (dayStats.status === "Fully Blocked") {
                        statusBorder = "border-red-200 bg-red-50/90 hover:bg-red-100/70";
                        dotColor = "bg-red-500";
                        statusLabel = "Blocked";
                      } else if (dayStats.status === "Sold Out") {
                        statusBorder = "border-red-200 bg-red-50/60 hover:bg-red-100/60";
                        dotColor = "bg-red-600";
                        statusLabel = "Sold Out";
                      } else if (dayStats.status === "Partially Booked") {
                        statusBorder = "border-amber-200 bg-amber-50/90 hover:bg-amber-100/70";
                        dotColor = "bg-amber-500";
                        statusLabel = `${dayStats.totalBooked} Booked`;
                      } else {
                        statusBorder = "border-slate-100 bg-white hover:bg-slate-50";
                        dotColor = "bg-emerald-500";
                        statusLabel = "Open";
                      }
                    } else {
                      statusBorder = "border-slate-100 bg-slate-50 opacity-25";
                    }

                    return (
                      <button
                        key={idx}
                        onClick={() => isCurrentMonth && !isPast && setSelectedDate(date)}
                        disabled={!isCurrentMonth || isPast}
                        title={isPast ? "Past date (unavailable)" : undefined}
                        className={`relative min-h-[70px] sm:min-h-[76px] flex flex-col items-start justify-between p-2 rounded-xl border text-left transition outline-none ${
                          isCurrentMonth && !isPast
                            ? "cursor-pointer"
                            : isPast
                            ? "cursor-not-allowed"
                            : "cursor-default"
                        } ${statusBorder} ${daySelected ? "!border-blue-600 ring-2 ring-blue-100 shadow-sm" : ""}`}
                        type="button"
                      >
                        <div className="flex w-full justify-between items-center">
                          <span
                            className={`font-bold text-xs ${
                              dayToday
                                ? "text-white rounded-md px-1.5 py-0.5 text-[10px]"
                                : daySelected
                                ? "text-blue-700"
                                : isPast
                                ? "text-slate-400 line-through"
                                : isCurrentMonth
                                ? "text-slate-800"
                                : "text-slate-300"
                            }`}
                            style={dayToday ? { background: "#1E3A8A" } : undefined}
                          >
                            {date.getDate()}
                          </span>
                          {isCurrentMonth && !isPast && <span className={`h-2 w-2 rounded-full ${dotColor}`} />}
                        </div>

                        {isPast ? (
                          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <X className="h-6 w-6 text-slate-300/90" strokeWidth={2.2} />
                          </div>
                        ) : isCurrentMonth ? (
                          <span className="text-[9px] text-slate-500 font-bold truncate w-full uppercase tracking-wide">
                            {statusLabel}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {/* Legend */}
                <div className="flex flex-wrap items-center gap-5 pt-3 border-t border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Open
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Partially Booked
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Sold Out / Blocked
                  </span>
                  <span className="flex items-center gap-1">
                    <X className="h-3.5 w-3.5 text-slate-400" strokeWidth={2.5} /> Past Date
                  </span>
                </div>
              </div>

              {/* Indian Festivals & Holidays Strip */}
              <div
                className="rounded-2xl bg-white border p-5 space-y-3"
                style={{ borderColor: "rgba(29,78,216,0.1)", boxShadow: "0 4px 18px rgba(13,27,74,0.04)" }}
              >
                <h3
                  className="text-xs uppercase tracking-wider font-bold flex items-center gap-2"
                  style={{ color: "#1D4ED8" }}
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Indian Festivals & Holidays ({currentMonth.toLocaleString("default", { month: "long" })})</span>
                </h3>
                {currentHolidays.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No major holidays recorded for this month.</p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {currentHolidays.map((holiday, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-3 rounded-xl border bg-slate-50/60 px-3 py-2.5"
                        style={{ borderColor: "rgba(29,78,216,0.08)" }}
                      >
                        <div
                          className="flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-mono font-bold shrink-0"
                          style={{
                            borderColor: "rgba(29,78,216,0.2)",
                            background: "white",
                            color: "#1D4ED8",
                          }}
                        >
                          {holiday.date}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-xs text-slate-800 truncate">{holiday.name}</p>
                          <span
                            className="inline-block text-[9px] font-bold uppercase tracking-wider"
                            style={{
                              color:
                                holiday.type === "Gazetted"
                                  ? "#DC2626"
                                  : holiday.type === "Restricted"
                                  ? "#D97706"
                                  : "#059669",
                            }}
                          >
                            {holiday.type}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* ── Right Sticky Day Occupancy Inspector ── */}
            <div
              className="rounded-2xl overflow-hidden bg-white border lg:sticky lg:top-6"
              style={{
                borderColor: "rgba(29,78,216,0.12)",
                boxShadow: "0 8px 28px rgba(13,27,74,0.08)",
              }}
            >
              {/* Dark Royal Header */}
              <div
                className="p-5 text-white flex items-center gap-3.5"
                style={{
                  background: "linear-gradient(135deg, #0D1B4A 0%, #1E3A8A 100%)",
                  borderBottom: "3px solid #DC2626",
                }}
              >
                <div className="h-12 w-12 rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 flex flex-col items-center justify-center shrink-0">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-blue-200 leading-none">
                    {selectedDate.toLocaleDateString("en-US", { month: "short" })}
                  </span>
                  <span className="text-xl font-bold leading-tight" style={{ fontFamily: "Georgia, serif" }}>
                    {selectedDate.getDate()}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-blue-200">Live Occupancy</div>
                  <div className="text-base font-bold truncate" style={{ fontFamily: "Georgia, serif" }}>
                    {selectedDate.toLocaleDateString("en-US", { weekday: "long", year: "numeric" })}
                  </div>
                </div>
              </div>

              <div className="p-5 space-y-5">
                {/* Status Banner */}
                <div
                  className="rounded-xl border p-3.5 flex items-center gap-3 text-xs"
                  style={{
                    borderColor:
                      selectedDateStats.status === "Fully Blocked" || selectedDateStats.status === "Sold Out"
                        ? "rgba(220,38,38,0.2)"
                        : selectedDateStats.status === "Partially Booked"
                        ? "rgba(217,119,6,0.2)"
                        : "rgba(5,150,105,0.2)",
                    background:
                      selectedDateStats.status === "Fully Blocked" || selectedDateStats.status === "Sold Out"
                        ? "rgba(220,38,38,0.05)"
                        : selectedDateStats.status === "Partially Booked"
                        ? "rgba(217,119,6,0.05)"
                        : "rgba(5,150,105,0.05)",
                    color:
                      selectedDateStats.status === "Fully Blocked" || selectedDateStats.status === "Sold Out"
                        ? "#DC2626"
                        : selectedDateStats.status === "Partially Booked"
                        ? "#D97706"
                        : "#059669",
                  }}
                >
                  {selectedDateStats.status === "Fully Blocked" ? (
                    <Lock className="h-5 w-5 shrink-0" />
                  ) : selectedDateStats.status === "Sold Out" ? (
                    <AlertTriangle className="h-5 w-5 shrink-0" />
                  ) : selectedDateStats.status === "Partially Booked" ? (
                    <CalendarIcon className="h-5 w-5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 shrink-0" />
                  )}
                  <div>
                    <p className="font-bold uppercase tracking-wider text-[10px]">{selectedDateStats.status}</p>
                    <p className="text-[11px] opacity-90 mt-0.5">
                      {selectedDateStats.status === "Fully Blocked"
                        ? "The entire hotel is blocked for public bookings."
                        : selectedDateStats.status === "Sold Out"
                        ? "Zero room availability remaining."
                        : selectedDateStats.status === "Partially Booked"
                        ? `${selectedDateStats.totalBooked} of ${selectedDateStats.totalRooms} rooms allocated.`
                        : "All rooms are open and available."}
                    </p>
                  </div>
                </div>

                {/* Room Breakdown Cards */}
                <div className="space-y-3">
                  <h4 className="text-slate-400 text-[10px] uppercase tracking-wider font-bold">Room Allocation</h4>
                  {selectedDateStats.rooms.map((room) => {
                    const percent = Math.min(100, Math.round((room.bookedCount / room.totalCapacity) * 100));
                    return (
                      <div
                        key={room.roomType}
                        className="rounded-xl border p-3 space-y-2"
                        style={{ borderColor: "#F1F5F9", background: "#FAFBFF" }}
                      >
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-2">
                            <Layers className="h-3.5 w-3.5 text-slate-400" />
                            <span className="font-bold text-slate-800 text-xs">{room.roomType}</span>
                          </div>
                          <span
                            className="text-[9px] rounded-full border px-2 py-0.5 font-bold uppercase"
                            style={{
                              borderColor:
                                room.isBlocked || room.availableCount === 0
                                  ? "rgba(220,38,38,0.2)"
                                  : room.bookedCount > 0
                                  ? "rgba(217,119,6,0.2)"
                                  : "rgba(5,150,105,0.2)",
                              color:
                                room.isBlocked || room.availableCount === 0
                                  ? "#DC2626"
                                  : room.bookedCount > 0
                                  ? "#D97706"
                                  : "#059669",
                            }}
                          >
                            {room.isBlocked ? "Blocked" : room.availableCount === 0 ? "Sold Out" : `${room.availableCount} Left`}
                          </span>
                        </div>
                        <div className="flex justify-between text-[10px] text-slate-500">
                          <span>
                            {room.bookedCount} / {room.totalCapacity} booked
                          </span>
                          {!room.isBlocked && (
                            <span>
                              ₹{roomRates[room.roomType]?.[0]?.price}
                              {roomRates[room.roomType]?.[1] && ` / ₹${roomRates[room.roomType]?.[1]?.price}`}
                            </span>
                          )}
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${room.isBlocked ? 100 : percent}%`,
                              background:
                                room.isBlocked || percent >= 100 ? "#DC2626" : percent > 0 ? "#D97706" : "#059669",
                            }}
                          />
                        </div>
                        {room.isBlocked && (
                          <div className="text-[10px] text-red-600 bg-red-50/70 border border-red-100 rounded px-2 py-1 italic">
                            Reason: {room.blockReason}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Active Bookings List */}
                <div className="space-y-2.5 pt-1">
                  <h4 className="text-slate-400 text-[10px] uppercase tracking-wider font-bold">
                    Bookings on Selected Day
                  </h4>
                  {selectedDateStats.bookings.length === 0 ? (
                    <div className="text-center py-5 rounded-xl border border-dashed border-slate-200 text-slate-400 text-xs flex items-center justify-center gap-2 bg-slate-50/50">
                      <DoorOpen className="h-4 w-4 text-slate-300" />
                      <span>No check-ins on this date.</span>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {selectedDateStats.bookings.map((b) => (
                        <div
                          key={b.id || b._id}
                          className="rounded-xl border p-3 space-y-1.5 text-xs"
                          style={{ borderColor: "#F1F5F9", background: "#FAFBFF" }}
                        >
                          <div className="flex justify-between items-start gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-slate-800 truncate">{b.guestName}</div>
                              <div className="text-[9px] font-mono font-bold text-red-600">{b.bookingId}</div>
                            </div>
                            <span
                              className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase border shrink-0"
                              style={{
                                borderColor: b.paymentStatus === "Paid" ? "rgba(5,150,105,0.2)" : "rgba(217,119,6,0.2)",
                                color: b.paymentStatus === "Paid" ? "#059669" : "#D97706",
                              }}
                            >
                              {b.paymentStatus}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                            <User className="h-3 w-3 text-slate-400" /> {b.roomType}
                          </div>
                          <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                            <Phone className="h-3 w-3 text-slate-400" /> {b.phone}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
