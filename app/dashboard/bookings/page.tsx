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
  LayoutGrid,
  Table2,
  ArrowRight,
  BedDouble,
  Users,
  Clock,
  IndianRupee,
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
              background: white !important;
              border: none !important;
              box-shadow: none !important;
              padding: 0 !important;
              margin: 0 !important;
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
          <div
            className="booking-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto backdrop-blur-sm"
            style={{ background: "rgba(13,27,74,0.52)" }}
            onClick={() => setModalOpen(false)}
          >
            <div
              className="booking-modal-dialog relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl p-6 md:p-8 shadow-2xl animate-scaleUp"
              style={{
                background: "white",
                border: "1px solid rgba(29,78,216,0.15)",
                color: "#334155",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Close button */}
              <button
                onClick={() => setModalOpen(false)}
                className="absolute top-4 right-4 rounded-xl p-2 transition outline-none cursor-pointer hover:bg-slate-100 no-print"
                style={{ color: "#64748B", background: "#F8FAFC" }}
              >
                <X className="h-5 w-5" />
              </button>

              <h2
                className="text-xl font-bold pb-4 mb-6 flex items-center gap-2 no-print"
                style={{
                  fontFamily: "Georgia, serif",
                  color: "#0D1B4A",
                  borderBottom: "2px solid",
                  borderImage: "linear-gradient(90deg, #1E3A8A, #DC2626) 1",
                }}
              >
                <FileText className="h-5 w-5" style={{ color: "#DC2626" }} />
                <span>Reservation Information</span>
              </h2>

              <div className="grid gap-6 md:grid-cols-2">
                {/* Left Column: Guest info & quick action controls */}
                <div className="space-y-6 no-print">
                  <div>
                    <h3
                      className="text-[10px] uppercase tracking-wider font-bold mb-2.5"
                      style={{ color: "#1E3A8A" }}
                    >
                      Guest Profile
                    </h3>
                    <div
                      className="rounded-xl p-4 space-y-2.5 text-xs"
                      style={{ background: "#F8FAFC", border: "1px solid rgba(29,78,216,0.1)" }}
                    >
                      <div className="flex justify-between">
                        <span className="text-slate-400">Name:</span>
                        <span className="font-semibold text-slate-900">{selectedBooking.guestName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Phone:</span>
                        <span className="font-semibold text-slate-900">{selectedBooking.phone}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Date of Birth:</span>
                        <span className="font-semibold text-slate-900">{selectedBooking.dob}</span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-slate-400 shrink-0">Special Request:</span>
                        <span className="font-semibold text-slate-900 text-right">
                          {selectedBooking.specialRequests || "None"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3
                      className="text-[10px] uppercase tracking-wider font-bold mb-2.5"
                      style={{ color: "#1E3A8A" }}
                    >
                      Operations Management
                    </h3>
                    <div className="space-y-2.5">
                      {/* Check In Action */}
                      {selectedBooking.bookingStatus === "Confirmed" && (
                        <button
                          onClick={() => handleStatusUpdate(selectedBooking.id || selectedBooking._id, "Checked In")}
                          disabled={updateLoading}
                          className="w-full flex items-center justify-center gap-2 rounded-xl text-white font-bold py-3 text-xs uppercase tracking-wider cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-50"
                          style={{
                            background: "linear-gradient(135deg, #1E3A8A, #1D4ED8)",
                            boxShadow: "0 2px 10px rgba(29,78,216,0.28)",
                          }}
                        >
                          <CheckCircle className="h-4 w-4" /> Check In Guest
                        </button>
                      )}

                      {/* Check Out Action */}
                      {selectedBooking.bookingStatus === "Checked In" && (
                        <button
                          onClick={() => handleStatusUpdate(selectedBooking.id || selectedBooking._id, "Checked Out")}
                          disabled={updateLoading}
                          className="w-full flex items-center justify-center gap-2 rounded-xl text-white font-bold py-3 text-xs uppercase tracking-wider cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-50"
                          style={{
                            background: "linear-gradient(135deg, #059669, #10B981)",
                            boxShadow: "0 2px 10px rgba(5,150,105,0.3)",
                          }}
                        >
                          <CheckCircle className="h-4 w-4" /> Check Out Guest (Collect Dues)
                        </button>
                      )}

                      {/* Collect Balance separately */}
                      {selectedBooking.bookingStatus !== "Cancelled" && selectedBooking.dueAmount > 0 && (
                        <button
                          onClick={() => handleCollectOutstanding(selectedBooking.id || selectedBooking._id)}
                          disabled={updateLoading}
                          className="w-full flex items-center justify-center gap-2 rounded-xl font-bold py-3 text-xs uppercase tracking-wider cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-50"
                          style={{
                            background: "rgba(217,119,6,0.08)",
                            color: "#D97706",
                            border: "1px solid rgba(217,119,6,0.22)",
                          }}
                        >
                          <DollarSign className="h-4 w-4" /> Record On-Site Payment (₹{selectedBooking.dueAmount})
                        </button>
                      )}

                      {/* Cancel Booking */}
                      {selectedBooking.bookingStatus !== "Cancelled" &&
                        selectedBooking.bookingStatus !== "Checked Out" && (
                          <button
                            onClick={() => {
                              setConfirmState({
                                isOpen: true,
                                title: "Cancel Reservation",
                                message: "Are you sure you want to cancel this booking?",
                                confirmText: "Cancel Reservation",
                                isDestructive: true,
                                onConfirm: () => {
                                  handleStatusUpdate(selectedBooking.id || selectedBooking._id, "Cancelled");
                                },
                              });
                            }}
                            disabled={updateLoading}
                            className="w-full flex items-center justify-center gap-2 rounded-xl font-bold py-3 text-xs uppercase tracking-wider cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-50"
                            style={{
                              background: "rgba(220,38,38,0.08)",
                              color: "#DC2626",
                              border: "1px solid rgba(220,38,38,0.2)",
                            }}
                          >
                            <XCircle className="h-4 w-4" /> Cancel Reservation
                          </button>
                        )}
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={handleDownload}
                      disabled={pdfLoading}
                      className="flex-1 flex items-center justify-center gap-2 rounded-xl text-xs font-bold uppercase tracking-wider py-3 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:bg-blue-50 active:translate-y-0 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                      style={{
                        background: "rgba(29,78,216,0.08)",
                        color: "#1D4ED8",
                        border: "1px solid rgba(29,78,216,0.15)",
                      }}
                    >
                      {pdfLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Generating PDF...
                        </>
                      ) : (
                        <>
                          <Download className="h-4 w-4" /> Download PDF
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => window.print()}
                      className="flex-1 flex items-center justify-center gap-2 rounded-xl text-xs font-bold uppercase tracking-wider py-3 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:bg-slate-100 active:translate-y-0 active:scale-[0.98]"
                      style={{
                        background: "rgba(100,116,139,0.08)",
                        color: "#475569",
                        border: "1px solid rgba(100,116,139,0.15)",
                      }}
                    >
                      <Printer className="h-4 w-4" /> Print Bill
                    </button>
                  </div>
                </div>

                {/* Right Column: Provisional Bill Visual (Print-Ready, Unchanged) */}
                <div
                  className="rounded-xl overflow-visible shadow-lg p-4 md:p-6 relative"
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

                    {/* Booking and bill metadata */}
                    <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f1f5f9", padding: "12px 0", fontSize: "10.5px" }}>
                      <div style={{ lineHeight: 1.75 }}>
                        <div><span style={{ color: "#64748b" }}>Invoice Number:</span> <span style={{ fontWeight: 700, fontFamily: "monospace", color: "#0f172a", marginLeft: "4px" }}>{selectedBooking.bookingId}</span></div>
                        <div><span style={{ color: "#64748b" }}>Guest Name:</span> <span style={{ fontWeight: 700, color: "#0f172a", marginLeft: "4px" }}>{selectedBooking.guestName}</span></div>
                        <div><span style={{ color: "#64748b" }}>Contact:</span> <span style={{ fontWeight: 700, color: "#0f172a", marginLeft: "4px" }}>{selectedBooking.phone}</span></div>
                      </div>
                      <div style={{ textAlign: "right", lineHeight: 1.75 }}>
                        <div><span style={{ color: "#64748b" }}>Date Issued:</span> <span style={{ fontWeight: 700, color: "#0f172a", marginLeft: "4px" }}>{new Date(selectedBooking.createdAt || new Date()).toLocaleDateString("en-US", { timeZone: "UTC" })}</span></div>
                        <div><span style={{ color: "#64748b" }}>Check-In:</span> <span style={{ fontWeight: 700, color: "#0f172a", marginLeft: "4px" }}>{new Date(selectedBooking.checkIn).toLocaleDateString("en-US", { timeZone: "UTC" })}</span></div>
                        <div><span style={{ color: "#64748b" }}>Check-Out:</span> <span style={{ fontWeight: 700, color: "#0f172a", marginLeft: "4px" }}>{new Date(selectedBooking.checkOut).toLocaleDateString("en-US", { timeZone: "UTC" })}</span></div>
                      </div>
                    </div>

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
                          {selectedBooking.rooms && selectedBooking.rooms.length > 0 ? (
                            selectedBooking.rooms.map((room: any, index: number) => {
                              const nights = getNights(selectedBooking.checkIn, selectedBooking.checkOut);
                              const mattressCount = room.guests > 2 && room.roomType !== "Standard" ? room.guests - 2 : 0;
                              return (
                                <tr key={index} style={{ borderBottom: "1px solid #f1f5f9" }}>
                                  <td style={{ padding: "7px 0", verticalAlign: "top" }}>
                                    <div style={{ fontWeight: 600, color: "#0f172a" }}>
                                      {room.quantity}x {room.roomType} ({room.selectedSubtype})
                                      {mattressCount > 0 ? ` + ${mattressCount} Extra Mattress${mattressCount > 1 ? "es" : ""}` : ""}
                                    </div>
                                    <div style={{ fontSize: "9.5px", color: "#94a3b8", marginTop: "2px" }}>Capacity: {room.guests} Guests</div>
                                  </td>
                                  <td style={{ padding: "7px 0", textAlign: "center", color: "#334155", verticalAlign: "top" }}>{nights}</td>
                                  <td style={{ padding: "7px 0", textAlign: "right", color: "#334155", verticalAlign: "top" }}>₹{room.pricePerNight}</td>
                                  <td style={{ padding: "7px 0", textAlign: "right", fontWeight: 700, color: "#0f172a", verticalAlign: "top" }}>
                                    ₹{room.pricePerNight * room.quantity * nights}
                                  </td>
                                </tr>
                              );
                            })
                          ) : (
                            <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                              <td style={{ padding: "7px 0", fontWeight: 600, color: "#0f172a" }}>{selectedBooking.roomType} ({selectedBooking.selectedSubtype})</td>
                              <td style={{ padding: "7px 0", textAlign: "center", color: "#334155" }}>{getNights(selectedBooking.checkIn, selectedBooking.checkOut)}</td>
                              <td style={{ padding: "7px 0", textAlign: "right", color: "#334155" }}>₹{Math.round(selectedBooking.totalAmount / getNights(selectedBooking.checkIn, selectedBooking.checkOut))}</td>
                              <td style={{ padding: "7px 0", textAlign: "right", fontWeight: 700, color: "#0f172a" }}>₹{selectedBooking.totalAmount}</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Totals panel */}
                    {(() => {
                      const nights = getNights(selectedBooking.checkIn, selectedBooking.checkOut);
                      const calculatedSubtotal =
                        selectedBooking.rooms && selectedBooking.rooms.length > 0
                          ? selectedBooking.rooms.reduce((acc: number, room: any) => acc + room.pricePerNight * room.quantity * nights, 0)
                          : Math.round(selectedBooking.totalAmount / 1.05);
                      const calculatedGst = Math.ceil(calculatedSubtotal * 0.05);

                      return (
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
                            <span style={{ fontWeight: 800 }}>₹{selectedBooking.totalAmount}</span>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between", color: "#16a34a", fontWeight: 600, marginTop: "2px" }}>
                            <span>Advance Received Online (Razorpay):</span>
                            <span>- ₹{selectedBooking.paidAmount}</span>
                          </div>

                          <div style={{ borderTop: "2.5px double #880000", paddingTop: "8px", marginTop: "8px", display: "flex", justifyContent: "space-between", fontFamily: "Georgia, serif", fontSize: "13px", fontWeight: 800, color: "#880000" }}>
                            <span>BALANCE DUE AT CHECK-IN:</span>
                            <span>₹{selectedBooking.dueAmount}</span>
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
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          </div>,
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
