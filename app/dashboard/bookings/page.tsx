"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import ConfirmDialog from "@/components/ConfirmDialog";
import {
  Search,
  Phone,
  DollarSign,
  Printer,
  X,
  CheckCircle,
  XCircle,
  FileText,
  Download,
  Loader2,
  RefreshCw,
  RotateCcw,
  LayoutGrid,
  Table2,
  ArrowRight,
  BedDouble,
  Users,
  Clock,
  IndianRupee,
  Calendar,
  Cake,
  MessageSquare,
  CreditCard,
  Hash,
  DoorOpen,
} from "lucide-react";
import { downloadBillPdf } from "@/lib/billGenerator";
import { HOTEL_LOGO_BASE64 } from "@/lib/logoBase64";

type ViewMode = "cards" | "table";

const STATUS_TABS = ["All", "Confirmed", "Checked In", "Checked Out", "Cancelled"] as const;

export default function BookingsManagement() {
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [selectedBooking, setSelectedBooking] = useState<any | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [updateLoading, setUpdateLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    isDestructive?: boolean;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {},
  });

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/bookings?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`
      );
      const data = await res.json();
      if (data.success) {
        setBookings(data.data || []);
      }
    } catch (err) {
      console.error("Failed to load bookings", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [search, status]);

  const handleStatusUpdate = async (id: string, newStatus: string) => {
    if (!id) {
      alert("Failed to update status: Invalid Booking ID reference");
      return;
    }
    setUpdateLoading(true);
    try {
      const res = await fetch(`/api/bookings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingStatus: newStatus }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSelectedBooking(data.data);
        fetchBookings();
      } else {
        alert(`Failed to update status: ${data.error || res.statusText || "Unknown server error"}`);
      }
    } catch (err: any) {
      alert(`Failed to update status: ${err.message || err}`);
    } finally {
      setUpdateLoading(false);
    }
  };

  const handleCollectOutstanding = async (id: string) => {
    if (!id) {
      alert("Failed to record payment: Invalid Booking ID reference");
      return;
    }
    setUpdateLoading(true);
    try {
      const res = await fetch(`/api/bookings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus: "Fully Paid" }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSelectedBooking(data.data);
        fetchBookings();
      } else {
        alert(`Failed to record payment: ${data.error || res.statusText || "Unknown server error"}`);
      }
    } catch (err: any) {
      alert(`Failed to record payment: ${err.message || err}`);
    } finally {
      setUpdateLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!selectedBooking) return;
    setPdfLoading(true);
    try {
      await downloadBillPdf(selectedBooking);
    } catch (err: any) {
      console.error("PDF generation error:", err);
      alert("Failed to download PDF: " + (err.message || "Unknown error"));
    } finally {
      setPdfLoading(false);
    }
  };

  const openDetailsModal = (booking: any) => {
    setSelectedBooking(booking);
    setModalOpen(true);
  };

  const getStatusMeta = (s: string) => {
    switch (s) {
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

  const getNights = (inDate: string, outDate: string) => {
    const start = new Date(inDate);
    const end = new Date(outDate);
    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);
    const diff = Math.abs(end.getTime() - start.getTime());
    return Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  };

  const getInitials = (name: string) => {
    if (!name) return "HD";
    const parts = name.trim().split(/\s+/);
    return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
  };

  const summary = useMemo(() => {
    const confirmed = bookings.filter((b) => b.bookingStatus === "Confirmed").length;
    const checkedIn = bookings.filter((b) => b.bookingStatus === "Checked In").length;
    const pendingDues = bookings.reduce(
      (sum, b) => sum + (b.bookingStatus !== "Cancelled" ? b.dueAmount || 0 : 0),
      0
    );
    return { total: bookings.length, confirmed, checkedIn, pendingDues };
  }, [bookings]);

  return (
    <>
      <div className="space-y-6 animate-fadeIn">
        {/* Print Specific CSS style injection */}
        <style jsx global>{`
          @media print {
            aside, header, main > a, .no-print {
              display: none !important;
            }
            body, main {
              background: white !important;
              color: black !important;
              padding: 0 !important;
              margin: 0 !important;
            }
            .booking-modal-backdrop {
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              height: auto !important;
              background: white !important;
              backdrop-filter: none !important;
              padding: 0 !important;
              margin: 0 !important;
              display: block !important;
              overflow: visible !important;
              z-index: auto !important;
            }
            .booking-modal-dialog {
              position: relative !important;
              width: 100% !important;
              max-width: 100% !important;
              height: auto !important;
              max-height: none !important;
              overflow: visible !important;
              display: block !important;
              background: white !important;
              border: none !important;
              box-shadow: none !important;
              padding: 0 !important;
              margin: 0 !important;
            }
            .booking-modal-body {
              overflow: visible !important;
              padding: 0 !important;
              background: white !important;
            }
            #print-receipt-section {
              width: 100% !important;
              padding: 0 !important;
              margin: 0 !important;
              background: white !important;
              color: black !important;
            }
          }
        `}</style>

        {/* ── Command Header ── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 no-print">
          <div>
            <h1
              className="text-2xl md:text-3xl font-bold"
              style={{
                fontFamily: "Georgia, serif",
                background: "linear-gradient(135deg, #0D1B4A, #1D4ED8)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              Guest Bookings
            </h1>
            <p className="text-xs md:text-sm mt-1" style={{ color: "#64748B" }}>
              Manage real-time guest reservations, check-ins, check-outs, and invoices.
            </p>
          </div>

          <button
            onClick={fetchBookings}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl text-xs font-bold uppercase tracking-wider py-2.5 px-5 cursor-pointer transition-all active:scale-95 text-white shrink-0 disabled:opacity-60"
            style={{
              background: "linear-gradient(135deg, #1E3A8A, #DC2626)",
              boxShadow: "0 4px 14px rgba(30,58,138,0.22)",
            }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Sync Data</span>
          </button>
        </div>

        {/* ── Mini KPI Strip ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 no-print">
          <div
            className="rounded-2xl p-4 flex items-center justify-between"
            style={{
              background: "white",
              border: "1px solid rgba(29,78,216,0.1)",
              boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
            }}
          >
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Showing</p>
              <p className="text-2xl font-bold mt-1 text-slate-900" style={{ fontFamily: "Georgia, serif" }}>
                {summary.total}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(29,78,216,0.08)", color: "#1D4ED8" }}>
              <FileText className="h-5 w-5" />
            </div>
          </div>

          <div
            className="rounded-2xl p-4 flex items-center justify-between"
            style={{
              background: "white",
              border: "1px solid rgba(217,119,6,0.15)",
              boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
            }}
          >
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Confirmed</p>
              <p className="text-2xl font-bold mt-1" style={{ color: "#D97706", fontFamily: "Georgia, serif" }}>
                {summary.confirmed}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(217,119,6,0.08)", color: "#D97706" }}>
              <Clock className="h-5 w-5" />
            </div>
          </div>

          <div
            className="rounded-2xl p-4 flex items-center justify-between"
            style={{
              background: "white",
              border: "1px solid rgba(5,150,105,0.15)",
              boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
            }}
          >
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Checked In</p>
              <p className="text-2xl font-bold mt-1" style={{ color: "#059669", fontFamily: "Georgia, serif" }}>
                {summary.checkedIn}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(5,150,105,0.08)", color: "#059669" }}>
              <Users className="h-5 w-5" />
            </div>
          </div>

          <div
            className="rounded-2xl p-4 flex items-center justify-between"
            style={{
              background: "white",
              border: "1px solid rgba(220,38,38,0.12)",
              boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
            }}
          >
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pending Dues</p>
              <p className="text-2xl font-bold mt-1" style={{ color: "#DC2626", fontFamily: "Georgia, serif" }}>
                ₹{summary.pendingDues.toLocaleString("en-IN")}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(220,38,38,0.08)", color: "#DC2626" }}>
              <IndianRupee className="h-5 w-5" />
            </div>
          </div>
        </div>

        {/* ── Filter & View Toolbar ── */}
        <div
          className="rounded-2xl p-4 space-y-3 no-print"
          style={{
            background: "white",
            border: "1px solid rgba(29,78,216,0.1)",
            boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
          }}
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            {/* Status Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_TABS.map((tab) => {
                const active = status === tab;
                const activeColor =
                  tab === "Confirmed"
                    ? "#D97706"
                    : tab === "Checked In"
                    ? "#059669"
                    : tab === "Cancelled"
                    ? "#DC2626"
                    : "#1E3A8A";
                return (
                  <button
                    key={tab}
                    onClick={() => setStatus(tab)}
                    className="rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition cursor-pointer border"
                    style={
                      active
                        ? {
                            background: activeColor,
                            borderColor: activeColor,
                            color: "white",
                            boxShadow: "0 2px 8px rgba(13,27,74,0.18)",
                          }
                        : {
                            background: "#F8FAFC",
                            borderColor: "#E2E8F0",
                            color: "#475569",
                          }
                    }
                  >
                    {tab === "All" ? "All Bookings" : tab}
                  </button>
                );
              })}
            </div>

            {/* Search + View Toggle */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1 sm:w-64">
                <Search className="absolute top-1/2 left-3 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search name, phone, ID..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 py-2 text-xs text-slate-700 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100 transition"
                />
                {search && (
                  <button
                    onClick={() => setSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 shrink-0">
                <button
                  onClick={() => setViewMode("cards")}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer"
                  style={
                    viewMode === "cards"
                      ? { background: "white", color: "#1E3A8A", boxShadow: "0 1px 4px rgba(13,27,74,0.08)" }
                      : { color: "#64748B" }
                  }
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span>Cards</span>
                </button>
                <button
                  onClick={() => setViewMode("table")}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer"
                  style={
                    viewMode === "table"
                      ? { background: "white", color: "#1E3A8A", boxShadow: "0 1px 4px rgba(13,27,74,0.08)" }
                      : { color: "#64748B" }
                  }
                >
                  <Table2 className="h-3.5 w-3.5" />
                  <span>Table</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ── Bookings Display Stage ── */}
        <div className="no-print">
          {loading ? (
            <div
              className="rounded-2xl p-20 text-center"
              style={{
                background: "white",
                border: "1px solid rgba(29,78,216,0.1)",
                boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
              }}
            >
              <div className="relative mx-auto mb-3 h-9 w-9">
                <div
                  className="absolute inset-0 rounded-full border-2 border-transparent animate-spin"
                  style={{ borderTopColor: "#DC2626", borderRightColor: "#1D4ED8" }}
                />
              </div>
              <p className="text-xs text-slate-400">Querying database...</p>
            </div>
          ) : bookings.length === 0 ? (
            <div
              className="rounded-2xl p-16 text-center text-sm text-slate-400"
              style={{ background: "white", border: "1px dashed #CBD5E1" }}
            >
              No bookings found matching the filters.
            </div>
          ) : viewMode === "cards" ? (
            /* ── MODERN RESERVATION TICKET CARDS VIEW ── */
            <div className="space-y-3">
              {bookings.map((b) => {
                const statusMeta = getStatusMeta(b.bookingStatus);
                const nights = getNights(b.checkIn, b.checkOut);
                const paidPct =
                  (b.totalAmount || 0) > 0
                    ? Math.min(100, Math.round(((b.paidAmount || 0) / b.totalAmount) * 100))
                    : 0;

                return (
                  <div
                    key={b.id || b._id}
                    onClick={() => openDetailsModal(b)}
                    className="relative overflow-hidden rounded-2xl bg-white border p-4 sm:p-5 pl-5 flex flex-col lg:flex-row lg:items-center gap-4 transition-all duration-200 cursor-pointer hover:translate-x-0.5 hover:border-blue-200"
                    style={{
                      borderColor: "rgba(29,78,216,0.1)",
                      boxShadow: "0 4px 18px rgba(13,27,74,0.05)",
                    }}
                  >
                    {/* Left Status Accent Strip */}
                    <span
                      className="absolute left-0 top-0 bottom-0 w-1.5"
                      style={{ background: statusMeta.bar }}
                    />

                    {/* Guest Identity */}
                    <div className="flex items-center gap-3.5 lg:w-64 shrink-0 min-w-0">
                      <div
                        className="h-11 w-11 rounded-xl flex items-center justify-center text-xs font-bold shrink-0"
                        style={{
                          background: "linear-gradient(135deg, #0D1B4A, #1D4ED8)",
                          color: "white",
                        }}
                      >
                        {getInitials(b.guestName)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 truncate">{b.guestName}</div>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <span
                            className="text-[10px] font-mono font-bold"
                            style={{ color: "#1D4ED8" }}
                          >
                            {b.bookingId}
                          </span>
                          <span className="text-[10px] text-slate-400 inline-flex items-center gap-1">
                            <Phone className="h-2.5 w-2.5" />
                            {b.phone}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Stay Range & Room */}
                    <div className="flex-1 min-w-0 lg:border-l lg:border-slate-100 lg:pl-5 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-800">
                        <span>
                          {new Date(b.checkIn).toLocaleDateString("en-US", {
                            timeZone: "UTC",
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                        <ArrowRight className="h-3 w-3 text-slate-300" />
                        <span>
                          {new Date(b.checkOut).toLocaleDateString("en-US", {
                            timeZone: "UTC",
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                        <span
                          className="rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                          style={{ background: "rgba(29,78,216,0.08)", color: "#1D4ED8" }}
                        >
                          {nights}N
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                        <BedDouble className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{b.roomType}</span>
                      </div>
                    </div>

                    {/* Payment Progress */}
                    <div className="lg:w-44 shrink-0 space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          ₹{(b.totalAmount || 0).toLocaleString("en-IN")}
                        </span>
                        <span
                          className="text-[10px] font-bold"
                          style={{ color: (b.dueAmount || 0) > 0 ? "#D97706" : "#059669" }}
                        >
                          {(b.dueAmount || 0) > 0
                            ? `₹${b.dueAmount.toLocaleString("en-IN")} due`
                            : "Paid"}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${b.bookingStatus === "Cancelled" ? 0 : paidPct}%`,
                            background: (b.dueAmount || 0) > 0 ? "#D97706" : "#059669",
                          }}
                        />
                      </div>
                    </div>

                    {/* Status & CTA */}
                    <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0">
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

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetailsModal(b);
                        }}
                        className="rounded-xl text-xs px-3.5 py-2 font-semibold cursor-pointer transition hover:bg-blue-100"
                        style={{
                          background: "rgba(29,78,216,0.08)",
                          color: "#1D4ED8",
                          border: "1px solid rgba(29,78,216,0.16)",
                        }}
                      >
                        Details
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* ── COMPACT TABLE VIEW ── */
            <div
              className="rounded-2xl overflow-hidden"
              style={{
                background: "white",
                border: "1px solid rgba(29,78,216,0.12)",
                boxShadow: "0 4px 20px rgba(13,27,74,0.06)",
              }}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr
                      className="text-[10px] uppercase tracking-wider font-bold"
                      style={{
                        background: "linear-gradient(135deg, #0D1B4A, #1E3A8A)",
                        color: "rgba(219,234,254,0.8)",
                      }}
                    >
                      <th className="px-6 py-4">Booking ID</th>
                      <th className="px-6 py-4">Primary Guest</th>
                      <th className="px-6 py-4">Stay Range</th>
                      <th className="px-6 py-4">Room Summary</th>
                      <th className="px-6 py-4 text-right">Total</th>
                      <th className="px-6 py-4 text-right">Balance Due</th>
                      <th className="px-6 py-4 text-center">Status</th>
                      <th className="px-6 py-4"></th>
                    </tr>
                  </thead>
                  <tbody className="text-sm" style={{ color: "#334155" }}>
                    {bookings.map((b, idx) => {
                      const statusMeta = getStatusMeta(b.bookingStatus);
                      return (
                        <tr
                          key={b.id || b._id}
                          className="transition-all duration-150"
                          style={{
                            borderBottom: "1px solid #F1F5F9",
                            background: idx % 2 === 0 ? "white" : "#FAFBFF",
                          }}
                          onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "#EFF6FF")}
                          onMouseLeave={(e) =>
                            ((e.currentTarget as HTMLElement).style.background = idx % 2 === 0 ? "white" : "#FAFBFF")
                          }
                        >
                          <td className="px-6 py-4 font-mono text-xs font-bold" style={{ color: "#1D4ED8" }}>
                            {b.bookingId}
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-semibold text-slate-900">{b.guestName}</div>
                            <div className="text-[10px] flex items-center gap-1 mt-0.5 text-slate-400">
                              <Phone className="h-3 w-3 inline" />
                              {b.phone}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-xs font-medium text-slate-800">
                              {new Date(b.checkIn).toLocaleDateString("en-US", {
                                timeZone: "UTC",
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </div>
                            <div className="text-[10px] mt-0.5 text-slate-400">
                              to{" "}
                              {new Date(b.checkOut).toLocaleDateString("en-US", {
                                timeZone: "UTC",
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                              <span className="ml-1 font-semibold" style={{ color: "#1D4ED8" }}>
                                ({getNights(b.checkIn, b.checkOut)}N)
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-xs max-w-xs truncate text-slate-600">{b.roomType}</td>
                          <td className="px-6 py-4 text-right font-bold text-slate-900">₹{b.totalAmount}</td>
                          <td className="px-6 py-4 text-right">
                            <span
                              className="font-bold"
                              style={{ color: b.dueAmount > 0 ? "#D97706" : "#059669" }}
                            >
                              ₹{b.dueAmount}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-center">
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
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button
                              onClick={() => openDetailsModal(b)}
                              className="rounded-lg text-xs px-3 py-1.5 font-semibold cursor-pointer transition-all"
                              style={{
                                background: "rgba(29,78,216,0.08)",
                                color: "#1D4ED8",
                                border: "1px solid rgba(29,78,216,0.15)",
                              }}
                            >
                              Details
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Portaled Reservation Details & Invoicing Modal ── */}
      {modalOpen &&
        selectedBooking &&
        typeof document !== "undefined" &&
        createPortal(
          (() => {
            const b = selectedBooking;
            const statusMeta = getStatusMeta(b.bookingStatus);
            const nights = getNights(b.checkIn, b.checkOut);
            const roomsList: any[] = Array.isArray(b.rooms) ? b.rooms : [];
            const totalRoomsCount =
              roomsList.length > 0
                ? roomsList.reduce((acc, r) => acc + (r.quantity || 1), 0)
                : 1;
            const totalGuestsCount =
              roomsList.length > 0
                ? roomsList.reduce((acc, r) => acc + (r.guests || 0), 0)
                : 0;
            const totalExtraMattresses =
              roomsList.length > 0
                ? roomsList.reduce(
                    (acc, r) =>
                      acc +
                      (r.guests > 2 && r.roomType !== "Standard" ? r.guests - 2 : 0),
                    0
                  )
                : 0;
            const paidPct =
              (b.totalAmount || 0) > 0
                ? Math.min(100, Math.round(((b.paidAmount || 0) / b.totalAmount) * 100))
                : 0;

            const getAgeFromDob = (dob?: string) => {
              if (!dob) return null;
              const birth = new Date(dob);
              if (Number.isNaN(birth.getTime())) return null;
              const today = new Date();
              let age = today.getFullYear() - birth.getFullYear();
              const m = today.getMonth() - birth.getMonth();
              if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
              return age >= 0 && age < 130 ? age : null;
            };
            const guestAge = getAgeFromDob(b.dob);
            const formattedDob = b.dob
              ? (() => {
                  const d = new Date(b.dob);
                  return Number.isNaN(d.getTime())
                    ? b.dob
                    : d.toLocaleDateString("en-IN", {
                        timeZone: "UTC",
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      });
                })()
              : "Not Provided";

            const formatDateShort = (val?: string) => {
              if (!val) return "—";
              const d = new Date(val);
              if (Number.isNaN(d.getTime())) return val;
              return d.toLocaleDateString("en-IN", {
                timeZone: "UTC",
                day: "2-digit",
                month: "short",
                year: "numeric",
              });
            };

            const formatDateTime = (val?: string) => {
              if (!val) return "—";
              const d = new Date(val);
              if (Number.isNaN(d.getTime())) return val;
              return d.toLocaleString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              });
            };

            const paymentStatusLabel =
              b.paymentStatus ||
              ((b.dueAmount || 0) <= 0
                ? "Fully Paid"
                : (b.paidAmount || 0) > 0
                ? "Advance Paid"
                : "Unpaid");

            const paymentBadgeStyle =
              paymentStatusLabel === "Fully Paid"
                ? { bg: "rgba(5,150,105,0.1)", color: "#059669", border: "rgba(5,150,105,0.22)" }
                : paymentStatusLabel === "Advance Paid"
                ? { bg: "rgba(217,119,6,0.1)", color: "#D97706", border: "rgba(217,119,6,0.22)" }
                : { bg: "rgba(220,38,38,0.1)", color: "#DC2626", border: "rgba(220,38,38,0.22)" };

            const calculatedSubtotal =
              roomsList.length > 0
                ? roomsList.reduce(
                    (acc: number, room: any) =>
                      acc + room.pricePerNight * (room.quantity || 1) * nights,
                    0
                  )
                : Math.round((b.totalAmount || 0) / 1.05);
            const calculatedGst = Math.ceil(calculatedSubtotal * 0.05);

            return (
              <div
                className="booking-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 overflow-y-auto bg-slate-900/60 backdrop-blur-sm"
                onClick={() => setModalOpen(false)}
              >
                <div
                  className="booking-modal-dialog relative w-full max-w-6xl bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh] border animate-scaleUp"
                  style={{ borderColor: "rgba(29,78,216,0.14)", color: "#334155" }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* ── Navy Gradient Header (matches modified dashboard modals) ── */}
                  <div
                    className="px-5 sm:px-7 py-4 sm:py-5 flex items-start sm:items-center justify-between gap-4 text-white shrink-0 no-print"
                    style={{
                      background: "linear-gradient(135deg, #0D1B4A 0%, #132254 50%, #1E3A8A 100%)",
                      borderBottom: "3px solid #DC2626",
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2
                          className="text-lg sm:text-xl font-bold flex items-center gap-2"
                          style={{ fontFamily: "Georgia, serif" }}
                        >
                          <FileText className="h-5 w-5 text-blue-300 shrink-0" />
                          <span>Reservation Information</span>
                        </h2>
                        <span className="font-mono text-xs font-bold bg-white/10 border border-white/15 text-blue-100 px-2.5 py-0.5 rounded-lg select-all">
                          {b.bookingId}
                        </span>
                        <span
                          className="inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border"
                          style={{
                            background: "rgba(255,255,255,0.12)",
                            color: "#FFFFFF",
                            borderColor: "rgba(255,255,255,0.22)",
                          }}
                        >
                          {b.bookingStatus}
                        </span>
                      </div>
                      <p className="text-xs text-blue-100/80 mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>Booked on {formatDateTime(b.createdAt)}</span>
                        <span className="hidden sm:inline text-blue-300/50">•</span>
                        <span>
                          {formatDateShort(b.checkIn)} → {formatDateShort(b.checkOut)} ({nights}{" "}
                          {nights === 1 ? "Night" : "Nights"})
                        </span>
                      </p>
                    </div>

                    <button
                      onClick={() => setModalOpen(false)}
                      className="p-2 rounded-xl bg-white/10 text-white hover:bg-white/20 transition cursor-pointer shrink-0"
                      aria-label="Close modal"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  {/* ── Scrollable Structured Body ── */}
                  <div className="booking-modal-body p-4 sm:p-6 overflow-y-auto flex-1 space-y-5 bg-slate-50/60">
                    {/* Top 4-Card Summary Strip */}
                    <div className="grid gap-3 grid-cols-2 lg:grid-cols-4 no-print">
                      <div className="bg-white p-3.5 rounded-xl border border-slate-100 shadow-sm">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          Stay Duration
                        </span>
                        <div className="mt-1 text-base font-bold text-slate-900">
                          {nights} {nights === 1 ? "Night" : "Nights"}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                          {formatDateShort(b.checkIn)} – {formatDateShort(b.checkOut)}
                        </div>
                      </div>

                      <div className="bg-white p-3.5 rounded-xl border border-slate-100 shadow-sm">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          Guests & Rooms
                        </span>
                        <div className="mt-1 text-base font-bold text-slate-900">
                          {totalRoomsCount} {totalRoomsCount === 1 ? "Room" : "Rooms"}
                          {totalGuestsCount > 0 ? ` · ${totalGuestsCount} Guests` : ""}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                          {b.assignedRoom
                            ? `Assigned: Room ${b.assignedRoom}`
                            : totalExtraMattresses > 0
                            ? `${totalExtraMattresses} Extra Mattress${totalExtraMattresses > 1 ? "es" : ""}`
                            : b.roomType}
                        </div>
                      </div>

                      <div className="bg-white p-3.5 rounded-xl border border-slate-100 shadow-sm">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          Total Tariff
                        </span>
                        <div className="mt-1 text-base font-bold text-slate-900">
                          ₹{(b.totalAmount || 0).toLocaleString("en-IN")}
                        </div>
                        <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">
                          ₹{(b.paidAmount || 0).toLocaleString("en-IN")} received
                        </div>
                      </div>

                      <div
                        className="p-3.5 rounded-xl border shadow-sm"
                        style={
                          (b.dueAmount || 0) > 0
                            ? { background: "rgba(255,251,235,0.85)", borderColor: "rgba(217,119,6,0.22)" }
                            : { background: "rgba(236,253,245,0.85)", borderColor: "rgba(5,150,105,0.22)" }
                        }
                      >
                        <span
                          className="text-[10px] font-bold uppercase tracking-wider"
                          style={{ color: (b.dueAmount || 0) > 0 ? "#B45309" : "#047857" }}
                        >
                          {(b.dueAmount || 0) > 0 ? "Balance Due" : "Payment Status"}
                        </span>
                        <div
                          className="mt-1 text-base font-black"
                          style={{ color: (b.dueAmount || 0) > 0 ? "#B45309" : "#047857" }}
                        >
                          {(b.dueAmount || 0) > 0
                            ? `₹${b.dueAmount.toLocaleString("en-IN")}`
                            : "Fully Paid"}
                        </div>
                        <div
                          className="text-[10px] font-semibold mt-0.5"
                          style={{ color: (b.dueAmount || 0) > 0 ? "#D97706" : "#059669" }}
                        >
                          {paymentStatusLabel}
                        </div>
                      </div>
                    </div>

                    {/* Main Two-Column Content */}
                    <div className="grid gap-5 lg:grid-cols-12 items-start">
                      {/* ── Left Column: Structured Guest Info + Stay + Payment + Actions ── */}
                      <div className="lg:col-span-5 space-y-4 no-print">
                        {/* Guest Profile Card */}
                        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                            <h3
                              className="text-[10px] uppercase tracking-wider font-bold flex items-center gap-1.5"
                              style={{ color: "#1E3A8A" }}
                            >
                              <Users className="h-3.5 w-3.5" />
                              Guest Information
                            </h3>
                            <span
                              className="inline-flex rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider border"
                              style={{
                                background: statusMeta.bg,
                                color: statusMeta.color,
                                borderColor: statusMeta.border,
                              }}
                            >
                              {b.bookingStatus}
                            </span>
                          </div>

                          <div className="p-4 space-y-4">
                            {/* Avatar Header */}
                            <div className="flex items-center gap-3">
                              <div
                                className="h-11 w-11 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 text-white"
                                style={{ background: "linear-gradient(135deg, #0D1B4A, #1D4ED8)" }}
                              >
                                {getInitials(b.guestName)}
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-sm text-slate-900 truncate">
                                  {b.guestName || "Guest"}
                                </div>
                                <a
                                  href={`tel:${b.phone || ""}`}
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline mt-0.5"
                                >
                                  <Phone className="h-3 w-3" />
                                  {b.phone || "No phone"}
                                </a>
                              </div>
                            </div>

                            {/* Detail Grid */}
                            <div className="grid grid-cols-2 gap-2.5 text-xs">
                              <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                                <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                  <Cake className="h-3 w-3" /> Date of Birth
                                </span>
                                <div className="font-semibold text-slate-800 mt-0.5">
                                  {formattedDob}
                                  {guestAge !== null && (
                                    <span className="text-[10px] font-medium text-slate-500 ml-1">
                                      ({guestAge} yrs)
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                                <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                  <Hash className="h-3 w-3" /> Booking Ref
                                </span>
                                <div className="font-mono font-bold text-blue-700 mt-0.5 text-[11px] truncate select-all">
                                  {b.bookingId}
                                </div>
                              </div>

                              <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                                <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                  <Users className="h-3 w-3" /> Total Guests
                                </span>
                                <div className="font-semibold text-slate-800 mt-0.5">
                                  {totalGuestsCount > 0 ? `${totalGuestsCount} Guests` : "Standard"}
                                </div>
                              </div>

                              <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5">
                                <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                  <DoorOpen className="h-3 w-3" /> Assigned Room
                                </span>
                                <div className="font-semibold text-slate-800 mt-0.5">
                                  {b.assignedRoom || "At Check-In"}
                                </div>
                              </div>
                            </div>

                            {/* Special Request */}
                            <div
                              className="rounded-xl p-3 text-xs border"
                              style={
                                b.specialRequests
                                  ? {
                                      background: "rgba(255,251,235,0.8)",
                                      borderColor: "rgba(217,119,6,0.22)",
                                    }
                                  : {
                                      background: "#F8FAFC",
                                      borderColor: "#E2E8F0",
                                    }
                              }
                            >
                              <span
                                className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                                style={{ color: b.specialRequests ? "#B45309" : "#64748B" }}
                              >
                                <MessageSquare className="h-3 w-3" />
                                Special Request
                              </span>
                              <p
                                className="mt-1 font-medium leading-relaxed"
                                style={{ color: b.specialRequests ? "#78350F" : "#94A3B8" }}
                              >
                                {b.specialRequests || "No special requests provided by the guest."}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Stay & Room Allocation Card */}
                        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                            <h3
                              className="text-[10px] uppercase tracking-wider font-bold flex items-center gap-1.5"
                              style={{ color: "#1E3A8A" }}
                            >
                              <BedDouble className="h-3.5 w-3.5" />
                              Stay & Room Allocation
                            </h3>
                            <span className="text-[10px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md">
                              {totalRoomsCount} {totalRoomsCount === 1 ? "Room" : "Rooms"}
                            </span>
                          </div>

                          <div className="p-4 space-y-3 text-xs">
                            <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-100 p-3">
                              <div>
                                <div className="text-[10px] text-slate-400 uppercase font-bold">Check-In</div>
                                <div className="font-bold text-slate-900 mt-0.5">{formatDateShort(b.checkIn)}</div>
                                <div className="text-[10px] text-slate-500">12:30 PM onwards</div>
                              </div>
                              <div className="flex flex-col items-center px-2">
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                                  {nights}N
                                </span>
                                <ArrowRight className="h-3.5 w-3.5 text-slate-300 mt-1" />
                              </div>
                              <div className="text-right">
                                <div className="text-[10px] text-slate-400 uppercase font-bold">Check-Out</div>
                                <div className="font-bold text-slate-900 mt-0.5">{formatDateShort(b.checkOut)}</div>
                                <div className="text-[10px] text-slate-500">10:00 AM</div>
                              </div>
                            </div>

                            <div className="space-y-2">
                              {roomsList.length > 0 ? (
                                roomsList.map((room: any, idx: number) => {
                                  const mattressCount =
                                    room.guests > 2 && room.roomType !== "Standard" ? room.guests - 2 : 0;
                                  return (
                                    <div
                                      key={idx}
                                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-white px-3 py-2.5"
                                    >
                                      <div className="min-w-0">
                                        <div className="font-semibold text-slate-900 truncate">
                                          {room.quantity || 1}× {room.roomType} ({room.selectedSubtype})
                                        </div>
                                        <div className="text-[10px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                                          <span>{room.guests} Guests</span>
                                          {mattressCount > 0 && (
                                            <span className="text-amber-700 font-semibold">
                                              +{mattressCount} Extra Mattress{mattressCount > 1 ? "es" : ""}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                      <div className="text-right shrink-0">
                                        <div className="font-bold text-slate-900">
                                          ₹{room.pricePerNight * (room.quantity || 1) * nights}
                                        </div>
                                        <div className="text-[10px] text-slate-400">
                                          ₹{room.pricePerNight}/night
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })
                              ) : (
                                <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-white px-3 py-2.5">
                                  <span className="font-semibold text-slate-900">
                                    {b.roomType} ({b.selectedSubtype || "AC"})
                                  </span>
                                  <span className="font-bold text-slate-900">₹{b.totalAmount}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Payment Breakdown Card */}
                        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                            <h3
                              className="text-[10px] uppercase tracking-wider font-bold flex items-center gap-1.5"
                              style={{ color: "#1E3A8A" }}
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                              Payment & Transaction
                            </h3>
                            <span
                              className="inline-flex rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider border"
                              style={{
                                background: paymentBadgeStyle.bg,
                                color: paymentBadgeStyle.color,
                                borderColor: paymentBadgeStyle.border,
                              }}
                            >
                              {paymentStatusLabel}
                            </span>
                          </div>

                          <div className="p-4 space-y-3 text-xs">
                            <div className="space-y-1.5">
                              <div className="flex justify-between text-slate-500">
                                <span>Payment Progress</span>
                                <span className="font-bold text-slate-800">{paidPct}%</span>
                              </div>
                              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${b.bookingStatus === "Cancelled" ? 0 : paidPct}%`,
                                    background: (b.dueAmount || 0) > 0 ? "#D97706" : "#059669",
                                  }}
                                />
                              </div>
                            </div>

                            {(b.razorpayPaymentId || b.razorpayOrderId) && (
                              <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5 space-y-1 font-mono text-[10px]">
                                {b.razorpayPaymentId && (
                                  <div className="flex justify-between gap-2">
                                    <span className="text-slate-400 font-sans">Payment ID:</span>
                                    <span className="font-semibold text-slate-700 select-all truncate">
                                      {b.razorpayPaymentId}
                                    </span>
                                  </div>
                                )}
                                {b.razorpayOrderId && (
                                  <div className="flex justify-between gap-2">
                                    <span className="text-slate-400 font-sans">Order ID:</span>
                                    <span className="font-semibold text-slate-700 select-all truncate">
                                      {b.razorpayOrderId}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}

                            <div className="flex justify-between items-center text-[10px] text-slate-400 pt-1">
                              <span className="flex items-center gap-1">
                                <Calendar className="h-3 w-3" /> Last Updated
                              </span>
                              <span>{formatDateTime(b.updatedAt || b.createdAt)}</span>
                            </div>
                          </div>
                        </div>

                        {/* Operations Management Card */}
                        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-2.5">
                          <h3
                            className="text-[10px] uppercase tracking-wider font-bold mb-1"
                            style={{ color: "#1E3A8A" }}
                          >
                            Operations Management
                          </h3>

                          {b.bookingStatus === "Confirmed" && (
                            <button
                              onClick={() => {
                                setConfirmState({
                                  isOpen: true,
                                  title: "Check In Guest",
                                  message: `Mark booking ${b.bookingId} (${b.guestName}) as Checked In?`,
                                  confirmText: "Check In",
                                  isDestructive: false,
                                  onConfirm: () => {
                                    handleStatusUpdate(b.id || b._id, "Checked In");
                                  },
                                });
                              }}
                              disabled={updateLoading}
                              className="w-full flex items-center justify-center gap-2 rounded-xl text-white font-bold py-2.5 text-xs uppercase tracking-wider cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-50"
                              style={{
                                background: "linear-gradient(135deg, #1E3A8A, #1D4ED8)",
                                boxShadow: "0 2px 10px rgba(29,78,216,0.28)",
                              }}
                            >
                              <CheckCircle className="h-4 w-4" /> Check In Guest
                            </button>
                          )}

                          {b.bookingStatus === "Checked In" && (
                            <>
                              <button
                                onClick={() => {
                                  setConfirmState({
                                    isOpen: true,
                                    title: "Check Out Guest",
                                    message: `Mark ${b.bookingId} (${b.guestName}) as Checked Out? This will also mark the full bill (₹${b.totalAmount}) as Fully Paid.`,
                                    confirmText: "Check Out",
                                    isDestructive: false,
                                    onConfirm: () => {
                                      handleStatusUpdate(b.id || b._id, "Checked Out");
                                    },
                                  });
                                }}
                                disabled={updateLoading}
                                className="w-full flex items-center justify-center gap-2 rounded-xl text-white font-bold py-2.5 text-xs uppercase tracking-wider cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-50"
                                style={{
                                  background: "linear-gradient(135deg, #059669, #10B981)",
                                  boxShadow: "0 2px 10px rgba(5,150,105,0.3)",
                                }}
                              >
                                <CheckCircle className="h-4 w-4" /> Check Out Guest (Collect Dues)
                              </button>
                              <button
                                onClick={() => {
                                  setConfirmState({
                                    isOpen: true,
                                    title: "Revert to Confirmed",
                                    message: `Change booking ${b.bookingId} back from Checked In to Confirmed?`,
                                    confirmText: "Revert",
                                    isDestructive: false,
                                    onConfirm: () => {
                                      handleStatusUpdate(b.id || b._id, "Confirmed");
                                    },
                                  });
                                }}
                                disabled={updateLoading}
                                className="w-full flex items-center justify-center gap-2 rounded-xl font-bold py-2.5 text-xs uppercase tracking-wider cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-50"
                                style={{
                                  background: "rgba(71,85,105,0.08)",
                                  color: "#475569",
                                  border: "1px solid rgba(71,85,105,0.2)",
                                }}
                              >
                                <RotateCcw className="h-4 w-4" /> Revert to Confirmed
                              </button>
                            </>
                          )}

                          {b.bookingStatus === "Checked Out" && (
                            <button
                              onClick={() => {
                                setConfirmState({
                                  isOpen: true,
                                  title: "Revert to Confirmed",
                                  message: `Change booking ${b.bookingId} back from Checked Out to Confirmed? Note: If payment was auto-marked as Fully Paid, please review the paid/due amount.`,
                                  confirmText: "Revert",
                                  isDestructive: false,
                                  onConfirm: () => {
                                    handleStatusUpdate(b.id || b._id, "Confirmed");
                                  },
                                });
                              }}
                              disabled={updateLoading}
                              className="w-full flex items-center justify-center gap-2 rounded-xl font-bold py-2.5 text-xs uppercase tracking-wider cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-50"
                              style={{
                                background: "rgba(71,85,105,0.08)",
                                color: "#475569",
                                border: "1px solid rgba(71,85,105,0.2)",
                              }}
                            >
                              <RotateCcw className="h-4 w-4" /> Revert to Confirmed
                            </button>
                          )}

                          {b.bookingStatus !== "Cancelled" && b.dueAmount > 0 && (
                            <button
                              onClick={() => handleCollectOutstanding(b.id || b._id)}
                              disabled={updateLoading}
                              className="w-full flex items-center justify-center gap-2 rounded-xl font-bold py-2.5 text-xs uppercase tracking-wider cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-50"
                              style={{
                                background: "rgba(217,119,6,0.08)",
                                color: "#D97706",
                                border: "1px solid rgba(217,119,6,0.22)",
                              }}
                            >
                              <DollarSign className="h-4 w-4" /> Record On-Site Payment (₹{b.dueAmount})
                            </button>
                          )}

                          {b.bookingStatus !== "Cancelled" && b.bookingStatus !== "Checked Out" && (
                            <button
                              onClick={() => {
                                setConfirmState({
                                  isOpen: true,
                                  title: "Cancel Reservation",
                                  message: "Are you sure you want to cancel this booking?",
                                  confirmText: "Cancel Reservation",
                                  isDestructive: true,
                                  onConfirm: () => {
                                    handleStatusUpdate(b.id || b._id, "Cancelled");
                                  },
                                });
                              }}
                              disabled={updateLoading}
                              className="w-full flex items-center justify-center gap-2 rounded-xl font-bold py-2.5 text-xs uppercase tracking-wider cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-50"
                              style={{
                                background: "rgba(220,38,38,0.08)",
                                color: "#DC2626",
                                border: "1px solid rgba(220,38,38,0.2)",
                              }}
                            >
                              <XCircle className="h-4 w-4" /> Cancel Reservation
                            </button>
                          )}

                          <div className="flex gap-2.5 pt-1">
                            <button
                              onClick={handleDownload}
                              disabled={pdfLoading}
                              className="flex-1 flex items-center justify-center gap-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wider py-2.5 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:bg-blue-50 active:translate-y-0 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                              style={{
                                background: "rgba(29,78,216,0.08)",
                                color: "#1D4ED8",
                                border: "1px solid rgba(29,78,216,0.15)",
                              }}
                            >
                              {pdfLoading ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Generating...
                                </>
                              ) : (
                                <>
                                  <Download className="h-3.5 w-3.5" /> Download PDF
                                </>
                              )}
                            </button>
                            <button
                              onClick={() => window.print()}
                              className="flex-1 flex items-center justify-center gap-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wider py-2.5 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:bg-slate-100 active:translate-y-0 active:scale-[0.98]"
                              style={{
                                background: "rgba(100,116,139,0.08)",
                                color: "#475569",
                                border: "1px solid rgba(100,116,139,0.15)",
                              }}
                            >
                              <Printer className="h-3.5 w-3.5" /> Print Bill
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* ── Right Column: Provisional Bill / Invoice Visual (Print & PDF Ready) ── */}
                      <div className="lg:col-span-7">
                        <div
                          className="rounded-2xl overflow-visible shadow-sm p-3 sm:p-5 relative"
                          style={{ background: "#ffffff", border: "1px solid #e2e8f0" }}
                        >
                          <div
                            id="print-receipt-section"
                            className="font-sans"
                            style={{
                              background: "#ffffff",
                              color: "#0f172a",
                              padding: "16px 20px 28px 20px",
                              lineHeight: 1.5,
                            }}
                          >
                            {/* Bill header */}
                            <div style={{ textAlign: "center", paddingBottom: "14px", borderBottom: "1px solid #e2e8f0" }}>
                              <img
                                src={HOTEL_LOGO_BASE64}
                                alt="Hotel Devang Logo"
                                style={{ height: "42px", width: "42px", objectFit: "contain", margin: "0 auto 6px", display: "block" }}
                              />
                              <span style={{ fontFamily: "Georgia, serif", fontSize: "1.25rem", fontWeight: 800, color: "#880000", letterSpacing: "1.5px", display: "block" }}>
                                HOTEL DEVANG
                              </span>
                              <span style={{ fontFamily: "monospace", fontSize: "9px", color: "#64748b", fontWeight: 600, display: "block", marginTop: "2px" }}>
                                GSTIN: 24AADFH4542D2ZU
                              </span>
                              <span style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.5px", color: "#64748b", fontWeight: 600, display: "block", marginTop: "2px" }}>
                                OPP CIRCUIT HOUSE, HOSPITAL RD, DWARKA, GUJARAT 361335
                              </span>
                              <span style={{ fontFamily: "monospace", fontSize: "10px", color: "#64748b", display: "block", marginTop: "3px" }}>
                                Ph: +91 98244 02132
                              </span>

                              <div style={{ borderTop: "1.5px solid rgba(136,0,0,0.25)", borderBottom: "1.5px solid rgba(136,0,0,0.25)", padding: "5px 0", marginTop: "10px", background: "#fff8f8" }}>
                                <span style={{ fontFamily: "Georgia, serif", fontSize: "11px", fontWeight: 800, color: "#880000", letterSpacing: "1px", textTransform: "uppercase", display: "block" }}>
                                  PROVISIONAL BILL
                                </span>
                              </div>
                            </div>

                            {/* Guest & Booking Information Grid */}
                            <div style={{ display: "flex", justifyContent: "space-between", gap: "16px", borderBottom: "1px solid #f1f5f9", padding: "12px 0", fontSize: "10.5px" }}>
                              <div style={{ lineHeight: 1.75 }}>
                                <div style={{ fontSize: "9px", fontWeight: 800, color: "#880000", textTransform: "uppercase", letterSpacing: "0.8px", marginBottom: "3px" }}>
                                  Guest Details
                                </div>
                                <div>
                                  <span style={{ color: "#64748b" }}>Guest Name:</span>{" "}
                                  <span style={{ fontWeight: 700, color: "#0f172a" }}>{b.guestName}</span>
                                </div>
                                <div>
                                  <span style={{ color: "#64748b" }}>Contact:</span>{" "}
                                  <span style={{ fontWeight: 700, color: "#0f172a" }}>{b.phone}</span>
                                </div>
                                {b.dob && (
                                  <div>
                                    <span style={{ color: "#64748b" }}>Date of Birth:</span>{" "}
                                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                                      {formattedDob}
                                      {guestAge !== null ? ` (${guestAge} yrs)` : ""}
                                    </span>
                                  </div>
                                )}
                                <div>
                                  <span style={{ color: "#64748b" }}>Guests / Rooms:</span>{" "}
                                  <span style={{ fontWeight: 700, color: "#0f172a" }}>
                                    {totalGuestsCount > 0 ? `${totalGuestsCount} Guests, ` : ""}
                                    {totalRoomsCount} {totalRoomsCount === 1 ? "Room" : "Rooms"}
                                  </span>
                                </div>
                                {b.assignedRoom && (
                                  <div>
                                    <span style={{ color: "#64748b" }}>Assigned Room:</span>{" "}
                                    <span style={{ fontWeight: 700, color: "#0f172a" }}>{b.assignedRoom}</span>
                                  </div>
                                )}
                              </div>

                              <div style={{ textAlign: "right", lineHeight: 1.75 }}>
                                <div style={{ fontSize: "9px", fontWeight: 800, color: "#880000", textTransform: "uppercase", letterSpacing: "0.8px", marginBottom: "3px" }}>
                                  Invoice Details
                                </div>
                                <div>
                                  <span style={{ color: "#64748b" }}>Invoice No.:</span>{" "}
                                  <span style={{ fontWeight: 700, fontFamily: "monospace", color: "#0f172a" }}>{b.bookingId}</span>
                                </div>
                                <div>
                                  <span style={{ color: "#64748b" }}>Date Issued:</span>{" "}
                                  <span style={{ fontWeight: 700, color: "#0f172a" }}>
                                    {new Date(b.createdAt || new Date()).toLocaleDateString("en-IN", { timeZone: "UTC" })}
                                  </span>
                                </div>
                                <div>
                                  <span style={{ color: "#64748b" }}>Check-In:</span>{" "}
                                  <span style={{ fontWeight: 700, color: "#0f172a" }}>
                                    {new Date(b.checkIn).toLocaleDateString("en-IN", { timeZone: "UTC" })}
                                  </span>
                                </div>
                                <div>
                                  <span style={{ color: "#64748b" }}>Check-Out:</span>{" "}
                                  <span style={{ fontWeight: 700, color: "#0f172a" }}>
                                    {new Date(b.checkOut).toLocaleDateString("en-IN", { timeZone: "UTC" })}
                                  </span>
                                </div>
                                <div>
                                  <span style={{ color: "#64748b" }}>Status:</span>{" "}
                                  <span style={{ fontWeight: 700, color: "#0f172a" }}>
                                    {b.bookingStatus} · {paymentStatusLabel}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Special Request & Online Payment Ref on Invoice */}
                            {(b.specialRequests || b.razorpayPaymentId) && (
                              <div style={{ marginTop: "10px", padding: "8px 10px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "6px", fontSize: "9.5px", lineHeight: 1.5, color: "#334155" }}>
                                {b.specialRequests && (
                                  <div>
                                    <span style={{ fontWeight: 700, color: "#0f172a" }}>Special Request: </span>
                                    <span>{b.specialRequests}</span>
                                  </div>
                                )}
                                {b.razorpayPaymentId && (
                                  <div style={{ marginTop: b.specialRequests ? "3px" : 0 }}>
                                    <span style={{ fontWeight: 700, color: "#0f172a" }}>Online Payment Ref: </span>
                                    <span style={{ fontFamily: "monospace" }}>{b.razorpayPaymentId}</span>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Room items billing table */}
                            <div style={{ marginTop: "14px" }}>
                              <span style={{ fontSize: "10.5px", fontWeight: 800, color: "#880000", textTransform: "uppercase", letterSpacing: "1px", display: "block", marginBottom: "8px" }}>
                                BILLING SUMMARY
                              </span>

                              <table style={{ width: "100%", fontSize: "10.5px", borderCollapse: "collapse" }}>
                                <thead>
                                  <tr style={{ borderBottom: "1.5px solid #cbd5e1", color: "#64748b", textAlign: "left", fontWeight: 700 }}>
                                    <th style={{ paddingBottom: "6px" }}>Description</th>
                                    <th style={{ paddingBottom: "6px", textAlign: "center" }}>Nights</th>
                                    <th style={{ paddingBottom: "6px", textAlign: "right" }}>Rate</th>
                                    <th style={{ paddingBottom: "6px", textAlign: "right" }}>Amount</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {roomsList.length > 0 ? (
                                    roomsList.map((room: any, index: number) => {
                                      const mattressCount =
                                        room.guests > 2 && room.roomType !== "Standard" ? room.guests - 2 : 0;
                                      return (
                                        <tr key={index} style={{ borderBottom: "1px solid #f1f5f9" }}>
                                          <td style={{ padding: "7px 0", verticalAlign: "top" }}>
                                            <div style={{ fontWeight: 600, color: "#0f172a" }}>
                                              {room.quantity}x {room.roomType} ({room.selectedSubtype})
                                              {mattressCount > 0
                                                ? ` + ${mattressCount} Extra Mattress${mattressCount > 1 ? "es" : ""}`
                                                : ""}
                                            </div>
                                            <div style={{ fontSize: "9.5px", color: "#94a3b8", marginTop: "2px" }}>
                                              Capacity: {room.guests} Guests
                                            </div>
                                          </td>
                                          <td style={{ padding: "7px 0", textAlign: "center", color: "#334155", verticalAlign: "top" }}>
                                            {nights}
                                          </td>
                                          <td style={{ padding: "7px 0", textAlign: "right", color: "#334155", verticalAlign: "top" }}>
                                            ₹{room.pricePerNight}
                                          </td>
                                          <td style={{ padding: "7px 0", textAlign: "right", fontWeight: 700, color: "#0f172a", verticalAlign: "top" }}>
                                            ₹{room.pricePerNight * room.quantity * nights}
                                          </td>
                                        </tr>
                                      );
                                    })
                                  ) : (
                                    <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                                      <td style={{ padding: "7px 0", fontWeight: 600, color: "#0f172a" }}>
                                        {b.roomType} ({b.selectedSubtype})
                                      </td>
                                      <td style={{ padding: "7px 0", textAlign: "center", color: "#334155" }}>{nights}</td>
                                      <td style={{ padding: "7px 0", textAlign: "right", color: "#334155" }}>
                                        ₹{Math.round(b.totalAmount / nights)}
                                      </td>
                                      <td style={{ padding: "7px 0", textAlign: "right", fontWeight: 700, color: "#0f172a" }}>
                                        ₹{b.totalAmount}
                                      </td>
                                    </tr>
                                  )}
                                </tbody>
                              </table>
                            </div>

                            {/* Totals panel */}
                            <div style={{ borderTop: "1.5px solid #e2e8f0", paddingTop: "10px", marginTop: "10px", fontSize: "11px", lineHeight: 1.75 }}>
                              <div style={{ display: "flex", justifyContent: "space-between", color: "#334155" }}>
                                <span>Room Tariff Subtotal:</span>
                                <span style={{ fontWeight: 600, color: "#0f172a" }}>₹{calculatedSubtotal}</span>
                              </div>
                              <div style={{ display: "flex", justifyContent: "space-between", color: "#334155", borderBottom: "1px solid #f1f5f9", paddingBottom: "4px" }}>
                                <span>Mandatory GST (5%):</span>
                                <span style={{ fontWeight: 600, color: "#0f172a" }}>₹{calculatedGst}</span>
                              </div>
                              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, color: "#0f172a", marginTop: "4px" }}>
                                <span>Total Staying Charges (incl. GST):</span>
                                <span style={{ fontWeight: 800 }}>₹{b.totalAmount}</span>
                              </div>
                              <div style={{ display: "flex", justifyContent: "space-between", color: "#16a34a", fontWeight: 600, marginTop: "2px" }}>
                                <span>Advance Received Online (Razorpay):</span>
                                <span>- ₹{b.paidAmount}</span>
                              </div>

                              <div style={{ borderTop: "2.5px double #880000", paddingTop: "8px", marginTop: "8px", display: "flex", justifyContent: "space-between", fontFamily: "Georgia, serif", fontSize: "13px", fontWeight: 800, color: "#880000" }}>
                                <span>BALANCE DUE AT CHECK-IN:</span>
                                <span>₹{b.dueAmount}</span>
                              </div>

                              <div style={{ borderTop: "1px dashed #cbd5e1", paddingTop: "10px", marginTop: "10px", fontSize: "10px", color: "#475569", lineHeight: 1.55 }}>
                                <div style={{ display: "flex", justifyContent: "space-between" }}>
                                  <span style={{ fontWeight: 600, color: "#334155" }}>Check-In Time:</span>
                                  <span style={{ fontWeight: 700, color: "#0f172a" }}>12:30 PM onwards</span>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", marginTop: "2px" }}>
                                  <span style={{ fontWeight: 600, color: "#334155" }}>Check-Out Time:</span>
                                  <span style={{ fontWeight: 700, color: "#0f172a" }}>10:00 AM</span>
                                </div>
                                <p style={{ fontSize: "9px", color: "#64748b", fontStyle: "italic", margin: "4px 0 0 0", lineHeight: 1.4 }}>
                                  * Note: 24-hour stay/booking service is not available. Standard check-in and check-out timings apply strictly.
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })(),
          document.body
        )}

      <ConfirmDialog
        isOpen={confirmState.isOpen}
        title={confirmState.title}
        message={confirmState.message}
        confirmText={confirmState.confirmText}
        cancelText={confirmState.cancelText}
        isDestructive={confirmState.isDestructive}
        onConfirm={() => {
          confirmState.onConfirm();
          setConfirmState((prev) => ({ ...prev, isOpen: false }));
        }}
        onCancel={() => setConfirmState((prev) => ({ ...prev, isOpen: false }))}
      />
    </>
  );
}
