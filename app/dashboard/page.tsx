"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Users,
  IndianRupee,
  BookmarkCheck,
  CalendarOff,
  CalendarDays,
  ArrowRight,
  TrendingUp,
  Clock,
  ShieldCheck,
  AlertCircle,
  ExternalLink,
  ClipboardList,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

type BookingRecord = {
  _id: string;
  id?: string;
  bookingId: string;
  guestName: string;
  roomType: string;
  checkIn: string;
  checkOut?: string;
  totalAmount: number;
  paidAmount?: number;
  dueAmount: number;
  bookingStatus: string;
};

export default function DashboardHome() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [bookings, setBookings] = useState<BookingRecord[]>([]);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await fetch("/api/bookings");
        if (!response.ok) throw new Error("Failed to load dashboard metrics");

        const resData = await response.json();
        setBookings((resData.data || []) as BookingRecord[]);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "An error occurred fetching dashboard data");
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  const getIstGreeting = () => {
    const hrStr = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hour12: false,
    }).format(new Date());
    const hr = Number(hrStr) % 24;
    if (hr < 12) return "Good Morning";
    if (hr < 17) return "Good Afternoon";
    return "Good Evening";
  };

  const [greeting, setGreeting] = useState(getIstGreeting);

  useEffect(() => {
    const interval = setInterval(() => {
      setGreeting(getIstGreeting());
    }, 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const metrics = useMemo(() => {
    let totalRevenue = 0;
    let outstandingRevenue = 0;
    let totalValue = 0;
    let activeStays = 0;
    let confirmed = 0;
    let checkedOut = 0;
    let cancelled = 0;
    let withDuesCount = 0;
    let todaysArrivals = 0;

    const todayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    bookings.forEach((b) => {
      if (b.bookingStatus === "Cancelled") {
        cancelled += 1;
        return;
      }
      totalRevenue += b.paidAmount || 0;
      outstandingRevenue += b.dueAmount || 0;
      totalValue += b.totalAmount || 0;
      if ((b.dueAmount || 0) > 0) withDuesCount += 1;
      if (b.bookingStatus === "Confirmed") confirmed += 1;
      if (b.bookingStatus === "Checked In") activeStays += 1;
      if (b.bookingStatus === "Checked Out") checkedOut += 1;
      if (b.checkIn && b.checkIn.substring(0, 10) === todayStr && b.bookingStatus !== "Checked Out") {
        todaysArrivals += 1;
      }
    });

    const collectionPct = totalValue > 0 ? Math.min(100, Math.round((totalRevenue / totalValue) * 100)) : 0;

    return {
      totalBookings: bookings.length,
      totalRevenue,
      outstandingRevenue,
      totalValue,
      activeStays,
      confirmed,
      checkedOut,
      cancelled,
      withDuesCount,
      todaysArrivals,
      collectionPct,
    };
  }, [bookings]);

  const recentBookings = useMemo(() => bookings.slice(0, 5), [bookings]);

  const getInitials = (name: string) => {
    if (!name) return "HD";
    const parts = name.trim().split(/\s+/);
    return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
  };

  const getStatusMeta = (status: string) => {
    switch (status) {
      case "Confirmed":
        return { bg: "rgba(217,119,6,0.1)", color: "#D97706", border: "rgba(217,119,6,0.22)", bar: "#D97706" };
      case "Checked In":
        return { bg: "rgba(5,150,105,0.1)", color: "#059669", border: "rgba(5,150,105,0.22)", bar: "#059669" };
      case "Checked Out":
        return { bg: "rgba(100,116,139,0.1)", color: "#64748B", border: "rgba(100,116,139,0.22)", bar: "#94A3B8" };
      case "Cancelled":
        return { bg: "rgba(220,38,38,0.1)", color: "#DC2626", border: "rgba(220,38,38,0.22)", bar: "#DC2626" };
      default:
        return { bg: "rgba(100,116,139,0.1)", color: "#64748B", border: "rgba(100,116,139,0.22)", bar: "#94A3B8" };
    }
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="text-center">
          <div className="relative mx-auto mb-4 h-12 w-12">
            <div
              className="absolute inset-0 rounded-full border-3 border-transparent animate-spin"
              style={{ borderTopColor: "#DC2626", borderRightColor: "#1D4ED8", borderWidth: "3px" }}
            />
          </div>
          <p className="text-sm font-medium" style={{ color: "#64748B" }}>
            Loading dashboard overview...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="rounded-2xl p-6 text-center max-w-lg mx-auto mt-10"
        style={{
          background: "#FFF5F5",
          border: "1px solid rgba(220,38,38,0.2)",
          color: "#DC2626",
        }}
      >
        <AlertCircle className="h-10 w-10 mx-auto mb-3" style={{ color: "#DC2626" }} />
        <h3 className="text-lg font-semibold mb-1">Metrics Loading Error</h3>
        <p className="text-sm opacity-80">{error}</p>
      </div>
    );
  }

  const pipelineSegments = [
    { label: "Confirmed", count: metrics.confirmed, color: "#D97706" },
    { label: "Checked In", count: metrics.activeStays, color: "#059669" },
    { label: "Checked Out", count: metrics.checkedOut, color: "#64748B" },
    { label: "Cancelled", count: metrics.cancelled, color: "#DC2626" },
  ];

  const totalPipeline = Math.max(1, metrics.totalBookings);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* ── Executive Hero Banner ── */}
      <div
        className="relative overflow-hidden rounded-3xl p-6 md:p-8 text-white"
        style={{
          background: "linear-gradient(135deg, #0D1B4A 0%, #1E3A8A 62%, #132254 100%)",
          boxShadow: "0 14px 36px rgba(13,27,74,0.2)",
        }}
      >
        {/* Subtle decorative glows */}
        <div
          className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full blur-3xl opacity-30"
          style={{ background: "#DC2626" }}
        />
        <div
          className="pointer-events-none absolute left-1/3 -bottom-28 h-60 w-60 rounded-full blur-3xl opacity-20"
          style={{ background: "#3B82F6" }}
        />

        <div className="relative flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-widest border border-white/15 bg-white/10 backdrop-blur-sm">
              <Sparkles className="h-3 w-3 text-red-400" />
              <span className="text-blue-100">Hotel Devang Control Center</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight" style={{ fontFamily: "Georgia, serif" }}>
              {greeting}, Hotel Devang
            </h1>
            <p className="text-xs md:text-sm text-blue-100/80 leading-relaxed">
              {metrics.todaysArrivals > 0
                ? `You have ${metrics.todaysArrivals} arrival${metrics.todaysArrivals > 1 ? "s" : ""} scheduled today and ${metrics.activeStays} active guest stay${metrics.activeStays !== 1 ? "s" : ""} in-house.`
                : `Currently hosting ${metrics.activeStays} active guest stay${metrics.activeStays !== 1 ? "s" : ""}. Monitor live revenue, arrivals, and room inventory below.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/dashboard/bookings"
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition active:scale-95"
              style={{
                background: "linear-gradient(135deg, #DC2626 0%, #B91C1C 100%)",
                boxShadow: "0 4px 14px rgba(220,38,38,0.35)",
              }}
            >
              <ClipboardList className="h-4 w-4" />
              <span>Bookings</span>
            </Link>
            <Link
              href="/dashboard/blocked-dates"
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white border border-white/20 bg-white/10 hover:bg-white/20 backdrop-blur-sm transition active:scale-95"
            >
              <CalendarOff className="h-4 w-4" />
              <span>Block Dates</span>
            </Link>
            <Link
              href="/dashboard/calendar"
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white border border-white/20 bg-white/10 hover:bg-white/20 backdrop-blur-sm transition active:scale-95"
            >
              <CalendarDays className="h-4 w-4" />
              <span>Calendar</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ── KPI Summary Strip ── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div
          className="rounded-2xl p-5 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5"
          style={{
            background: "white",
            border: "1px solid rgba(29,78,216,0.12)",
            boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Total Bookings</span>
            <div className="p-2 rounded-xl" style={{ background: "rgba(29,78,216,0.1)", color: "#1D4ED8" }}>
              <BookmarkCheck className="h-4.5 w-4.5" />
            </div>
          </div>
          <div>
            <div className="text-2xl md:text-3xl font-bold text-slate-900" style={{ fontFamily: "Georgia, serif" }}>
              {metrics.totalBookings}
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              {metrics.confirmed} confirmed &middot; {metrics.cancelled} cancelled
            </p>
          </div>
        </div>

        <div
          className="rounded-2xl p-5 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5"
          style={{
            background: "white",
            border: "1px solid rgba(5,150,105,0.14)",
            boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Advance Collected</span>
            <div className="p-2 rounded-xl" style={{ background: "rgba(5,150,105,0.1)", color: "#059669" }}>
              <IndianRupee className="h-4.5 w-4.5" />
            </div>
          </div>
          <div>
            <div className="text-2xl md:text-3xl font-bold text-slate-900" style={{ fontFamily: "Georgia, serif" }}>
              ₹{metrics.totalRevenue.toLocaleString("en-IN")}
            </div>
            <div className="mt-2 space-y-1">
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${metrics.collectionPct}%`, background: "#059669" }}
                />
              </div>
              <p className="text-[10px] text-emerald-600 font-semibold">{metrics.collectionPct}% collected of total value</p>
            </div>
          </div>
        </div>

        <div
          className="rounded-2xl p-5 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5"
          style={{
            background: "white",
            border: "1px solid rgba(217,119,6,0.16)",
            boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Outstanding Dues</span>
            <div className="p-2 rounded-xl" style={{ background: "rgba(217,119,6,0.1)", color: "#D97706" }}>
              <TrendingUp className="h-4.5 w-4.5" />
            </div>
          </div>
          <div>
            <div className="text-2xl md:text-3xl font-bold text-slate-900" style={{ fontFamily: "Georgia, serif" }}>
              ₹{metrics.outstandingRevenue.toLocaleString("en-IN")}
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              Across {metrics.withDuesCount} active {metrics.withDuesCount === 1 ? "booking" : "bookings"}
            </p>
          </div>
        </div>

        <div
          className="rounded-2xl p-5 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5"
          style={{
            background: "white",
            border: "1px solid rgba(220,38,38,0.14)",
            boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Active Stays</span>
            <div className="p-2 rounded-xl" style={{ background: "rgba(220,38,38,0.1)", color: "#DC2626" }}>
              <Users className="h-4.5 w-4.5" />
            </div>
          </div>
          <div>
            <div className="text-2xl md:text-3xl font-bold text-slate-900" style={{ fontFamily: "Georgia, serif" }}>
              {metrics.activeStays}
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              {metrics.todaysArrivals} arriving today
            </p>
          </div>
        </div>
      </div>

      {/* ── Main Split Workspace ── */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Left: Pipeline + Recent Reservations Feed */}
        <div className="lg:col-span-2 space-y-5">
          {/* Reservation Pipeline Strip */}
          <div
            className="rounded-2xl p-5 space-y-3.5"
            style={{
              background: "white",
              border: "1px solid rgba(29,78,216,0.1)",
              boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800" style={{ fontFamily: "Georgia, serif" }}>
                Reservation Pipeline
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {metrics.totalBookings} Total Records
              </span>
            </div>

            <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-100">
              {pipelineSegments.map((seg) => {
                if (seg.count === 0) return null;
                const widthPct = (seg.count / totalPipeline) * 100;
                return (
                  <div
                    key={seg.label}
                    style={{ width: `${widthPct}%`, background: seg.color }}
                    className="h-full transition-all duration-500 first:rounded-l-full last:rounded-r-full"
                    title={`${seg.label}: ${seg.count}`}
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-slate-600">
              {pipelineSegments.map((seg) => (
                <div key={seg.label} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: seg.color }} />
                  <span className="font-medium">{seg.label}</span>
                  <span className="font-bold text-slate-900">{seg.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Reservations Cards */}
          <div
            className="rounded-2xl p-5 sm:p-6 space-y-4"
            style={{
              background: "white",
              border: "1px solid rgba(29,78,216,0.1)",
              boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
            }}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2
                className="text-base font-bold flex items-center gap-2.5"
                style={{ color: "#0F172A", fontFamily: "Georgia, serif" }}
              >
                <div className="p-1.5 rounded-lg" style={{ background: "rgba(29,78,216,0.1)" }}>
                  <Clock className="h-4 w-4" style={{ color: "#1D4ED8" }} />
                </div>
                <span>Recent Reservations</span>
              </h2>
              <Link
                href="/dashboard/bookings"
                className="group inline-flex items-center gap-1 text-xs font-bold transition-colors"
                style={{ color: "#DC2626" }}
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>

            {recentBookings.length === 0 ? (
              <div className="text-center py-12 text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                No reservations recorded yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentBookings.map((b) => {
                  const statusMeta = getStatusMeta(b.bookingStatus);
                  return (
                    <Link
                      key={b._id}
                      href="/dashboard/bookings"
                      className="relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-3.5 pl-4 transition-all hover:bg-blue-50/40"
                      style={{
                        borderColor: "rgba(29,78,216,0.1)",
                        background: "#FAFBFF",
                      }}
                    >
                      <span
                        className="absolute left-0 top-0 bottom-0 w-1"
                        style={{ background: statusMeta.bar }}
                      />

                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="h-10 w-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0"
                          style={{
                            background: "linear-gradient(135deg, #1E3A8A, #1D4ED8)",
                            color: "white",
                          }}
                        >
                          {getInitials(b.guestName)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-slate-900 truncate">{b.guestName}</span>
                            <span
                              className="text-[9px] font-mono px-1.5 py-0.5 rounded font-bold"
                              style={{
                                background: "rgba(29,78,216,0.08)",
                                color: "#1D4ED8",
                              }}
                            >
                              {b.bookingId}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {b.roomType} &bull; Check-in:{" "}
                            {new Date(b.checkIn).toLocaleDateString("en-US", {
                              timeZone: "UTC",
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pl-13 sm:pl-0">
                        <div className="text-left sm:text-right">
                          <div className="text-sm font-bold text-slate-900">
                            ₹{(b.totalAmount || 0).toLocaleString("en-IN")}
                          </div>
                          <div
                            className="text-[10px] font-semibold"
                            style={{ color: (b.dueAmount || 0) > 0 ? "#D97706" : "#059669" }}
                          >
                            {(b.dueAmount || 0) > 0
                              ? `₹${b.dueAmount.toLocaleString("en-IN")} due`
                              : "Fully Paid"}
                          </div>
                        </div>
                        <span
                          className="inline-flex rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider border"
                          style={{
                            background: statusMeta.bg,
                            color: statusMeta.color,
                            borderColor: statusMeta.border,
                          }}
                        >
                          {b.bookingStatus}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Quick Operations Tile Grid + Revenue Snapshot */}
        <div className="space-y-5">
          {/* Quick Operations 2x2 Grid */}
          <div
            className="rounded-2xl p-5 space-y-4"
            style={{
              background: "white",
              border: "1px solid rgba(29,78,216,0.1)",
              boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
            }}
          >
            <h2
              className="text-base font-bold pb-3 border-b border-slate-100"
              style={{ color: "#0F172A", fontFamily: "Georgia, serif" }}
            >
              Quick Operations
            </h2>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/dashboard/bookings"
                className="rounded-xl border p-3.5 space-y-2.5 transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50/40"
                style={{ borderColor: "#E2E8F0", background: "#FAFBFF" }}
              >
                <div className="h-9 w-9 rounded-lg flex items-center justify-center" style={{ background: "rgba(29,78,216,0.1)", color: "#1D4ED8" }}>
                  <ClipboardList className="h-4.5 w-4.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800">Check-ins</div>
                  <div className="text-[10px] text-slate-400">Manage guests</div>
                </div>
              </Link>

              <Link
                href="/dashboard/blocked-dates"
                className="rounded-xl border p-3.5 space-y-2.5 transition-all hover:-translate-y-0.5 hover:border-red-200 hover:bg-red-50/40"
                style={{ borderColor: "#E2E8F0", background: "#FAFBFF" }}
              >
                <div className="h-9 w-9 rounded-lg flex items-center justify-center" style={{ background: "rgba(220,38,38,0.1)", color: "#DC2626" }}>
                  <CalendarOff className="h-4.5 w-4.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800">Block Dates</div>
                  <div className="text-[10px] text-slate-400">Close inventory</div>
                </div>
              </Link>

              <Link
                href="/dashboard/calendar"
                className="rounded-xl border p-3.5 space-y-2.5 transition-all hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-emerald-50/40"
                style={{ borderColor: "#E2E8F0", background: "#FAFBFF" }}
              >
                <div className="h-9 w-9 rounded-lg flex items-center justify-center" style={{ background: "rgba(5,150,105,0.1)", color: "#059669" }}>
                  <CalendarDays className="h-4.5 w-4.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800">Availability</div>
                  <div className="text-[10px] text-slate-400">Month calendar</div>
                </div>
              </Link>

              <a
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border p-3.5 space-y-2.5 transition-all hover:-translate-y-0.5 hover:border-amber-200 hover:bg-amber-50/40"
                style={{ borderColor: "#E2E8F0", background: "#FAFBFF" }}
              >
                <div className="h-9 w-9 rounded-lg flex items-center justify-center" style={{ background: "rgba(217,119,6,0.1)", color: "#D97706" }}>
                  <ExternalLink className="h-4.5 w-4.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800">Public Site</div>
                  <div className="text-[10px] text-slate-400">Booking portal</div>
                </div>
              </a>
            </div>
          </div>

          {/* Revenue Summary Card */}
          <div
            className="rounded-2xl p-5 space-y-3.5"
            style={{
              background: "white",
              border: "1px solid rgba(29,78,216,0.1)",
              boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800" style={{ fontFamily: "Georgia, serif" }}>
                Revenue Health
              </h3>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                style={{ background: "rgba(5,150,105,0.1)", color: "#059669" }}
              >
                <CheckCircle2 className="h-3 w-3" />
                {metrics.collectionPct}%
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between items-center py-2 border-b border-slate-100">
                <span className="text-slate-500">Gross Booking Value</span>
                <span className="font-bold text-slate-900">₹{metrics.totalValue.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-100">
                <span className="text-slate-500">Received Online / Advance</span>
                <span className="font-bold text-emerald-600">₹{metrics.totalRevenue.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between items-center pt-1">
                <span className="text-slate-500">Balance Receivable</span>
                <span className="font-bold text-amber-600">₹{metrics.outstandingRevenue.toLocaleString("en-IN")}</span>
              </div>
            </div>
          </div>

          {/* Owner Privileges Badge */}
          <div
            className="rounded-2xl p-4 flex gap-3 text-xs leading-relaxed"
            style={{
              background: "linear-gradient(135deg, rgba(30,58,138,0.05), rgba(220,38,38,0.04))",
              border: "1px solid rgba(29,78,216,0.12)",
            }}
          >
            <ShieldCheck className="h-5 w-5 shrink-0 mt-0.5" style={{ color: "#1D4ED8" }} />
            <div>
              <span className="font-bold block mb-0.5" style={{ color: "#1E3A8A" }}>
                Owner Privileges Active
              </span>
              <span className="text-[11px]" style={{ color: "#64748B" }}>
                Full administrative access to reservations, payments, invoices, and live room availability.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
