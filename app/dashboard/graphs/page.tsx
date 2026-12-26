"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  TrendingUp,
  BedDouble,
  IndianRupee,
  CalendarRange,
  RefreshCw,
  XCircle,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart";

type RangeKey = "7d" | "30d" | "90d" | "365d" | "all";
type RoomFilter = "All" | "Standard" | "Deluxe" | "Super Deluxe" | "Suite";

interface GraphsResponse {
  success: boolean;
  kpis: {
    totalRevenue: number;
    collectedRevenue: number;
    outstandingDue: number;
    activeBookings: number;
    totalBookings: number;
    avgBookingValue: number;
    avgOccupancyPct: number;
    avgStayNights: number;
    cancellationRatePct: number;
    totalCapacity: number;
  };
  timeline: Array<{
    date: string;
    label: string;
    revenue: number;
    collected: number;
    due: number;
    bookings: number;
    occupancyRooms: number;
    occupancyPct: number;
  }>;
  forecast: Array<{
    date: string;
    label: string;
    bookedRooms: number;
    availableRooms: number;
    blockedRooms: number;
    occupancyPct: number;
  }>;
  statusBreakdown: Array<{ name: string; value: number; fill: string }>;
  paymentBreakdown: Array<{ name: string; value: number; fill: string }>;
  roomTypeBreakdown: Array<{
    roomType: string;
    bookings: number;
    roomsBooked: number;
    revenue: number;
    acCount: number;
    nonAcCount: number;
  }>;
  subtypeBreakdown: Array<{ name: string; value: number; fill: string }>;
  weekdayDemand: Array<{ day: string; checkIns: number }>;
  isMonthlyBucket: boolean;
}

const RANGE_OPTIONS: { key: RangeKey; label: string }[] = [
  { key: "7d", label: "7D" },
  { key: "30d", label: "30D" },
  { key: "90d", label: "90D" },
  { key: "365d", label: "1Y" },
  { key: "all", label: "All Time" },
];

const ROOM_FILTERS: RoomFilter[] = [
  "All",
  "Standard",
  "Deluxe",
  "Super Deluxe",
  "Suite",
];

const revenueChartConfig = {
  revenue: { label: "Total Value", color: "#1E3A8A" },
  collected: { label: "Collected", color: "#059669" },
  due: { label: "Pending Due", color: "#D97706" },
} satisfies ChartConfig;

const occupancyChartConfig = {
  occupancyPct: { label: "Occupancy %", color: "#1D4ED8" },
} satisfies ChartConfig;

const bookingsChartConfig = {
  bookings: { label: "Bookings", color: "#DC2626" },
} satisfies ChartConfig;

const roomTypeChartConfig = {
  revenue: { label: "Revenue (₹)", color: "#1E3A8A" },
  roomsBooked: { label: "Rooms Sold", color: "#DC2626" },
} satisfies ChartConfig;

const forecastChartConfig = {
  bookedRooms: { label: "Booked", color: "#1E3A8A" },
  availableRooms: { label: "Available", color: "#10B981" },
  blockedRooms: { label: "Blocked", color: "#DC2626" },
} satisfies ChartConfig;

const weekdayChartConfig = {
  checkIns: { label: "Check-ins", color: "#2563EB" },
} satisfies ChartConfig;

const statusChartConfig = {
  Confirmed: { label: "Confirmed", color: "#1D4ED8" },
  "Checked In": { label: "Checked In", color: "#059669" },
  "Checked Out": { label: "Checked Out", color: "#64748B" },
  Cancelled: { label: "Cancelled", color: "#DC2626" },
} satisfies ChartConfig;

const paymentChartConfig = {
  "Fully Paid": { label: "Fully Paid", color: "#059669" },
  "Advance Paid": { label: "Advance Paid", color: "#D97706" },
  Unpaid: { label: "Unpaid", color: "#DC2626" },
} satisfies ChartConfig;

const subtypeChartConfig = {
  "AC Rooms": { label: "AC Rooms", color: "#1E3A8A" },
  "Non-AC Rooms": { label: "Non-AC Rooms", color: "#F59E0B" },
} satisfies ChartConfig;

function formatINR(value: number): string {
  return `₹${Math.round(value || 0).toLocaleString("en-IN")}`;
}

export default function GraphsPage() {
  const [range, setRange] = useState<RangeKey>("30d");
  const [roomType, setRoomType] = useState<RoomFilter>("All");
  const [data, setData] = useState<GraphsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ range, roomType });
      const res = await fetch(`/api/graphs?${params.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to load analytics data");
      }
      setData(json as GraphsResponse);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load graphs");
    } finally {
      setLoading(false);
    }
  }, [range, roomType]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const statusDataNonZero = (data?.statusBreakdown || []).filter((d) => d.value > 0);
  const paymentDataNonZero = (data?.paymentBreakdown || []).filter((d) => d.value > 0);
  const subtypeDataNonZero = (data?.subtypeBreakdown || []).filter((d) => d.value > 0);

  return (
    <div className="space-y-6 animate-fadeIn pb-8">
      {/* ── Hero Banner ── */}
      <div
        className="relative overflow-hidden rounded-3xl p-6 sm:p-8 text-white shadow-lg"
        style={{
          background:
            "linear-gradient(135deg, #0D1B4A 0%, #1E3A8A 58%, #312E81 100%)",
        }}
      >
        <div
          className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full opacity-20 blur-3xl"
          style={{ background: "#DC2626" }}
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-blue-100 mb-3">
              <Sparkles className="h-3.5 w-3.5 text-rose-300" />
              Hotel Devang Analytics
            </div>
            <h1
              className="text-2xl sm:text-3xl font-bold tracking-tight"
              style={{ fontFamily: "Georgia, serif" }}
            >
              Graphs & Insights
            </h1>
            <p className="mt-1.5 text-sm text-blue-100/85 max-w-xl">
              Track live revenue, room occupancy, booking trends, and your upcoming 30-day demand forecast.
            </p>
          </div>

          <button
            onClick={fetchAnalytics}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition cursor-pointer disabled:opacity-60 self-start lg:self-auto"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* ── Filters Bar ── */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
            <CalendarRange className="h-3.5 w-3.5" />
            Range
          </span>
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              onClick={() => setRange(opt.key)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                range === opt.key
                  ? "bg-[#1E3A8A] text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
            Room
          </span>
          <select
            value={roomType}
            onChange={(e) => setRoomType(e.target.value as RoomFilter)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100 cursor-pointer"
          >
            {ROOM_FILTERS.map((rf) => (
              <option key={rf} value={rf}>
                {rf === "All" ? "All Room Types" : rf}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Error Banner ── */}
      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ── Loading Skeleton ── */}
      {loading && !data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 rounded-2xl border border-slate-200 bg-white animate-pulse"
            />
          ))}
        </div>
      ) : data ? (
        <>
          {/* ── Row 1: KPI Cards ── */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Total Revenue
                </p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <IndianRupee className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
                {formatINR(data.kpis.totalRevenue)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {formatINR(data.kpis.collectedRevenue)} collected •{" "}
                {formatINR(data.kpis.outstandingDue)} due
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Avg Booking Value
                </p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
                {formatINR(data.kpis.avgBookingValue)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {data.kpis.activeBookings} active bookings • {data.kpis.avgStayNights} avg nights
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Avg Occupancy
                </p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                  <BedDouble className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
                {data.kpis.avgOccupancyPct}%
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Out of {data.kpis.totalCapacity} total rooms
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Cancellation Rate
                </p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-[#DC2626]">
                  <XCircle className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
                {data.kpis.cancellationRatePct}%
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Across {data.kpis.totalBookings} total records
              </p>
            </div>
          </div>

          {/* ── Row 2: Revenue Trend + Booking Status Donut ── */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <div className="xl:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Revenue Trend
                  </h2>
                  <p className="text-xs text-slate-500">
                    Total booking value vs collected advance vs pending dues
                  </p>
                </div>
                <BarChart3 className="h-4 w-4 text-slate-400" />
              </div>

              <ChartContainer config={revenueChartConfig} className="h-[290px] w-full">
                <AreaChart data={data.timeline} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="fillRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1E3A8A" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#1E3A8A" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="fillCollected" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={58}
                    tickFormatter={(v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`)}
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        indicator="dot"
                        valueFormatter={(v) => formatINR(Number(v))}
                      />
                    }
                  />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="revenue"
                    stroke="#1E3A8A"
                    strokeWidth={2.2}
                    fill="url(#fillRevenue)"
                  />
                  <Area
                    type="monotone"
                    dataKey="collected"
                    name="collected"
                    stroke="#059669"
                    strokeWidth={2.2}
                    fill="url(#fillCollected)"
                  />
                  <Area
                    type="monotone"
                    dataKey="due"
                    name="due"
                    stroke="#D97706"
                    strokeWidth={2}
                    fill="transparent"
                    strokeDasharray="4 4"
                  />
                </AreaChart>
              </ChartContainer>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm flex flex-col">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900">
                  Booking Status
                </h2>
                <p className="text-xs text-slate-500">
                  Distribution of reservations in selected range
                </p>
              </div>
              {statusDataNonZero.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                  No bookings in this range
                </div>
              ) : (
                <ChartContainer config={statusChartConfig} className="h-[260px] w-full my-auto">
                  <PieChart>
                    <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                    <ChartLegend content={<ChartLegendContent nameKey="name" />} />
                    <Pie
                      data={statusDataNonZero}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={58}
                      outerRadius={90}
                      paddingAngle={3}
                    >
                      {statusDataNonZero.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Pie>
                  </PieChart>
                </ChartContainer>
              )}
            </div>
          </div>

          {/* ── Row 3: Occupancy % + Bookings Over Time ── */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900">
                  Occupancy Rate %
                </h2>
                <p className="text-xs text-slate-500">
                  Daily share of rooms occupied ({data.kpis.totalCapacity} capacity)
                </p>
              </div>
              <ChartContainer config={occupancyChartConfig} className="h-[250px] w-full">
                <AreaChart data={data.timeline} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="fillOcc" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={42}
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        indicator="line"
                        valueFormatter={(v) => `${v}%`}
                      />
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="occupancyPct"
                    name="occupancyPct"
                    stroke="#1D4ED8"
                    strokeWidth={2.2}
                    fill="url(#fillOcc)"
                  />
                </AreaChart>
              </ChartContainer>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900">
                  Bookings Over Time
                </h2>
                <p className="text-xs text-slate-500">
                  Number of confirmed/active bookings by {data.isMonthlyBucket ? "month" : "check-in date"}
                </p>
              </div>
              <ChartContainer config={bookingsChartConfig} className="h-[250px] w-full">
                <BarChart data={data.timeline} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis tickLine={false} axisLine={false} width={36} allowDecimals={false} />
                  <ChartTooltip content={<ChartTooltipContent indicator="dot" />} />
                  <Bar
                    dataKey="bookings"
                    name="bookings"
                    fill="#DC2626"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ChartContainer>
            </div>
          </div>

          {/* ── Row 4: Room Type Revenue + Payment Breakdown ── */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <div className="xl:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900">
                  Room Type Performance
                </h2>
                <p className="text-xs text-slate-500">
                  Estimated revenue contribution by room category
                </p>
              </div>
              <ChartContainer config={roomTypeChartConfig} className="h-[260px] w-full">
                <BarChart data={data.roomTypeBreakdown} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="roomType" tickLine={false} axisLine={false} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={58}
                    tickFormatter={(v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`)}
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        valueFormatter={(v, name) =>
                          name === "revenue" ? formatINR(Number(v)) : `${v} rooms`
                        }
                      />
                    }
                  />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar dataKey="revenue" name="revenue" fill="#1E3A8A" radius={[8, 8, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ChartContainer>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm flex flex-col">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900">
                  Payment Status
                </h2>
                <p className="text-xs text-slate-500">
                  Collection split for active bookings
                </p>
              </div>
              {paymentDataNonZero.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                  No payment records in this range
                </div>
              ) : (
                <ChartContainer config={paymentChartConfig} className="h-[250px] w-full my-auto">
                  <PieChart>
                    <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                    <ChartLegend content={<ChartLegendContent nameKey="name" />} />
                    <Pie
                      data={paymentDataNonZero}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={86}
                      paddingAngle={3}
                    >
                      {paymentDataNonZero.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Pie>
                  </PieChart>
                </ChartContainer>
              )}
            </div>
          </div>

          {/* ── Row 5: Upcoming 30-Day Forecast ── */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="mb-4">
              <h2 className="text-base font-bold text-slate-900">
                Upcoming 30-Day Room Forecast
              </h2>
              <p className="text-xs text-slate-500">
                Booked vs available vs blocked rooms starting today (IST)
              </p>
            </div>
            <ChartContainer config={forecastChartConfig} className="h-[270px] w-full">
              <BarChart data={data.forecast} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={16} />
                <YAxis tickLine={false} axisLine={false} width={38} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey="bookedRooms" name="bookedRooms" stackId="a" fill="#1E3A8A" />
                <Bar dataKey="blockedRooms" name="blockedRooms" stackId="a" fill="#DC2626" />
                <Bar
                  dataKey="availableRooms"
                  name="availableRooms"
                  stackId="a"
                  fill="#10B981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          </div>

          {/* ── Row 6: Weekday Demand + AC vs Non-AC ── */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <div className="xl:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900">
                  Check-in Demand by Weekday
                </h2>
                <p className="text-xs text-slate-500">
                  Spot peak days for weekend or seasonal pricing
                </p>
              </div>
              <ChartContainer config={weekdayChartConfig} className="h-[240px] w-full">
                <BarChart data={data.weekdayDemand} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="day" tickLine={false} axisLine={false} />
                  <YAxis tickLine={false} axisLine={false} width={36} allowDecimals={false} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="checkIns"
                    name="checkIns"
                    fill="#2563EB"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                  />
                </BarChart>
              </ChartContainer>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm flex flex-col">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900">
                  AC vs Non-AC Split
                </h2>
                <p className="text-xs text-slate-500">
                  Room count booked by cooling type
                </p>
              </div>
              {subtypeDataNonZero.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                  No room data in this range
                </div>
              ) : (
                <ChartContainer config={subtypeChartConfig} className="h-[230px] w-full my-auto">
                  <PieChart>
                    <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                    <ChartLegend content={<ChartLegendContent nameKey="name" />} />
                    <Pie
                      data={subtypeDataNonZero}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {subtypeDataNonZero.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Pie>
                  </PieChart>
                </ChartContainer>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
