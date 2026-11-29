"use client";

import React, { useEffect, useState } from "react";
import ConfirmDialog from "@/components/ConfirmDialog";
import {
  Search,
  Filter,
  Calendar,
  Phone,
  DollarSign,
  Printer,
  X,
  Clock,
  User,
  CheckCircle,
  XCircle,
  FileText,
  Download,
  Loader2
} from "lucide-react";
import { downloadBillPdf } from "@/lib/billGenerator";
import { HOTEL_LOGO_BASE64 } from "@/lib/logoBase64";

export default function BookingsManagement() {
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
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
    onConfirm: () => { },
  });

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/bookings?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`);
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
        body: JSON.stringify({ bookingStatus: newStatus })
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
        body: JSON.stringify({ paymentStatus: "Fully Paid" })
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

  const getStatusStyle = (status: string): React.CSSProperties => {
    switch (status) {
      case "Confirmed":
        return { background: "rgba(217,119,6,0.1)", color: "#D97706", border: "1px solid rgba(217,119,6,0.2)" };
      case "Checked In":
        return { background: "rgba(5,150,105,0.1)", color: "#059669", border: "1px solid rgba(5,150,105,0.2)" };
      case "Checked Out":
        return { background: "rgba(100,116,139,0.1)", color: "#64748B", border: "1px solid rgba(100,116,139,0.2)" };
      case "Cancelled":
        return { background: "rgba(220,38,38,0.1)", color: "#DC2626", border: "1px solid rgba(220,38,38,0.2)" };
      default:
        return { background: "rgba(100,116,139,0.1)", color: "#64748B", border: "1px solid rgba(100,116,139,0.2)" };
    }
  };

  const getNights = (inDate: string, outDate: string) => {
    const start = new Date(inDate);
    const end = new Date(outDate);
    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);
    const diff = Math.abs(end.getTime() - start.getTime());
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  return (
    <>
      <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto">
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
            .fixed.inset-0.z-50 {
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
            .fixed.inset-0.z-50 > div {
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
            .fixed.inset-0.z-50 div.border-amber-200\/50 {
              border: none !important;
              box-shadow: none !important;
              background: white !important;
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

        {/* Header */}
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between no-print">
          <div>
            <h1
              className="text-2xl md:text-3xl font-bold"
              style={{ fontFamily: "Georgia, serif", background: "linear-gradient(135deg, #0D1B4A, #1D4ED8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}
            >Guest Bookings</h1>
            <p className="text-xs md:text-sm mt-1" style={{ color: "#64748B" }}>Manage real-time guest reservations, check-ins, check-outs, and invoices.</p>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="grid gap-3 md:grid-cols-4 no-print">
          {/* Search */}
          <div className="relative md:col-span-2">
            <Search className="absolute top-1/2 left-3 -translate-y-1/2 h-4 w-4" style={{ color: "#94A3B8" }} />
            <input
              type="text"
              placeholder="Search by name, phone or booking code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl pl-10 pr-4 py-2.5 text-sm outline-none transition-all"
              style={{ background: "white", border: "1px solid rgba(29,78,216,0.15)", color: "#1E293B" }}
            />
          </div>

          {/* Status Filter */}
          <div className="relative">
            <Filter className="absolute top-1/2 left-3 -translate-y-1/2 h-4 w-4 pointer-events-none" style={{ color: "#94A3B8" }} />
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-xl pl-10 pr-4 py-2.5 text-sm outline-none appearance-none cursor-pointer"
              style={{ background: "white", border: "1px solid rgba(29,78,216,0.15)", color: "#1E293B" }}
            >
              <option value="All">All Bookings</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Checked In">Checked In</option>
              <option value="Checked Out">Checked Out</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          {/* Reload button */}
          <button
            onClick={fetchBookings}
            className="rounded-xl text-xs font-bold uppercase tracking-wider py-2.5 px-4 cursor-pointer transition-all active:scale-[0.98]"
            style={{ background: "linear-gradient(135deg, #1E3A8A, #DC2626)", color: "white", boxShadow: "0 2px 10px rgba(30,58,138,0.3)" }}
          >
            Sync Data
          </button>
        </div>

        {/* Bookings Table */}
        <div
          className="rounded-2xl overflow-hidden no-print"
          style={{ background: "white", border: "1px solid rgba(29,78,216,0.12)", boxShadow: "0 4px 20px rgba(13,27,74,0.06)" }}
        >
          {loading ? (
            <div className="text-center py-20">
              <div className="relative mx-auto mb-3 h-8 w-8">
                <div className="absolute inset-0 rounded-full border-2 border-transparent animate-spin" style={{ borderTopColor: "#DC2626", borderRightColor: "#1D4ED8" }} />
              </div>
              <p className="text-sm" style={{ color: "#94A3B8" }}>Querying database...</p>
            </div>
          ) : bookings.length === 0 ? (
            <div className="text-center py-20 text-sm" style={{ color: "#94A3B8" }}>
              No bookings found matching the filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr
                    className="text-[10px] uppercase tracking-wider font-bold"
                    style={{ background: "linear-gradient(135deg, #0D1B4A, #1E3A8A)", color: "rgba(219,234,254,0.7)" }}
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
                  {bookings.map((b, idx) => (
                    <tr
                      key={b.id || b._id}
                      className="transition-all duration-150"
                      style={{ borderBottom: "1px solid #F1F5F9", background: idx % 2 === 0 ? "white" : "#FAFBFF" }}
                      onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.background = "#EFF6FF"}
                      onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.background = idx % 2 === 0 ? "white" : "#FAFBFF"}
                    >
                      <td className="px-6 py-4 font-mono text-xs font-bold" style={{ color: "#1D4ED8" }}>{b.bookingId}</td>
                      <td className="px-6 py-4">
                        <div className="font-semibold" style={{ color: "#0F172A" }}>{b.guestName}</div>
                        <div className="text-[10px] flex items-center gap-1 mt-0.5" style={{ color: "#94A3B8" }}>
                          <Phone className="h-3 w-3 inline" />
                          {b.phone}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-xs font-medium" style={{ color: "#1E293B" }}>
                          {new Date(b.checkIn).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" })}
                        </div>
                        <div className="text-[10px] mt-0.5" style={{ color: "#94A3B8" }}>
                          to {new Date(b.checkOut).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" })}
                          <span className="ml-1 font-semibold" style={{ color: "#1D4ED8" }}>({getNights(b.checkIn, b.checkOut)}N)</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs max-w-xs truncate" style={{ color: "#475569" }}>{b.roomType}</td>
                      <td className="px-6 py-4 text-right font-bold" style={{ color: "#0F172A" }}>₹{b.totalAmount}</td>
                      <td className="px-6 py-4 text-right">
                        <span className="font-bold" style={{ color: b.dueAmount > 0 ? "#D97706" : "#059669" }}>
                          ₹{b.dueAmount}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span
                          className="inline-flex rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                          style={getStatusStyle(b.bookingStatus)}
                        >
                          {b.bookingStatus}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => openDetailsModal(b)}
                          className="rounded-lg text-xs px-3 py-1.5 font-semibold cursor-pointer transition-all"
                          style={{ background: "rgba(29,78,216,0.08)", color: "#1D4ED8", border: "1px solid rgba(29,78,216,0.15)" }}
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Details & Invoicing Modal */}
      {modalOpen && selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm" style={{ background: "rgba(13,27,74,0.6)" }}>
          <div
            className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl p-6 md:p-8 shadow-2xl animate-scaleUp"
            style={{ background: "white", border: "1px solid rgba(202,160,53,0.25)", color: "#334155" }}
          >
            {/* Close button */}
            <button
              onClick={() => setModalOpen(false)}
              className="absolute top-4 right-4 rounded-xl p-2 transition outline-none cursor-pointer hover:bg-zinc-100 no-print"
              style={{ color: "#94A3B8", background: "#F8FAFC" }}
            >
              <X className="h-5 w-5" />
            </button>

            <h2
              className="text-xl font-bold pb-4 mb-6 flex items-center gap-2 no-print"
              style={{ fontFamily: "Georgia, serif", color: "#880000", borderBottom: "2px solid", borderImage: "linear-gradient(90deg, #880000, #caa035) 1" }}
            >
              <FileText className="h-5 w-5" style={{ color: "#caa035" }} />
              <span>Reservation Information</span>
            </h2>

            <div className="grid gap-6 md:grid-cols-2">
              {/* Left Column: Guest info & quick action controls */}
              <div className="space-y-6 no-print">
                <div>
                  <h3 className="text-xs uppercase tracking-wider font-bold mb-3" style={{ color: "#caa035" }}>Guest Profile</h3>
                  <div className="rounded-xl p-4 space-y-2 text-xs" style={{ background: "#FAF9F6", border: "1px solid rgba(202,160,53,0.15)" }}>
                    <div className="flex justify-between"><span style={{ color: "#94A3B8" }}>Name:</span> <span className="font-semibold" style={{ color: "#0F172A" }}>{selectedBooking.guestName}</span></div>
                    <div className="flex justify-between"><span style={{ color: "#94A3B8" }}>Phone:</span> <span className="font-semibold" style={{ color: "#0F172A" }}>{selectedBooking.phone}</span></div>
                    <div className="flex justify-between"><span style={{ color: "#94A3B8" }}>Date of Birth:</span> <span className="font-semibold" style={{ color: "#0F172A" }}>{selectedBooking.dob}</span></div>
                    <div className="flex justify-between"><span style={{ color: "#94A3B8" }}>Special Request:</span> <span className="font-semibold" style={{ color: "#0F172A" }}>{selectedBooking.specialRequests || "None"}</span></div>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs uppercase tracking-wider font-bold mb-3" style={{ color: "#caa035" }}>Operations Management</h3>
                  <div className="space-y-2.5">
                    {/* Check In Action */}
                    {selectedBooking.bookingStatus === "Confirmed" && (
                      <button
                        onClick={() => handleStatusUpdate(selectedBooking.id || selectedBooking._id, "Checked In")}
                        disabled={updateLoading}
                        className="w-full flex items-center justify-center gap-2 rounded-xl text-white font-bold py-3 text-xs uppercase tracking-wider cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-50"
                        style={{ background: "linear-gradient(135deg, #caa035, #ffd700)", boxShadow: "0 2px 10px rgba(202,160,53,0.3)" }}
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
                        style={{ background: "linear-gradient(135deg, #059669, #10B981)", boxShadow: "0 2px 10px rgba(5,150,105,0.3)" }}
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
                        style={{ background: "rgba(202,160,53,0.08)", color: "#caa035", border: "1px solid rgba(202,160,53,0.2)" }}
                      >
                        <DollarSign className="h-4 w-4" /> Record On-Site Payment (₹{selectedBooking.dueAmount})
                      </button>
                    )}

                    {/* Cancel Booking */}
                    {selectedBooking.bookingStatus !== "Cancelled" && selectedBooking.bookingStatus !== "Checked Out" && (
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
                            }
                          });
                        }}
                        disabled={updateLoading}
                        className="w-full flex items-center justify-center gap-2 rounded-xl font-bold py-3 text-xs uppercase tracking-wider cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-50"
                        style={{ background: "rgba(220,38,38,0.08)", color: "#DC2626", border: "1px solid rgba(220,38,38,0.2)" }}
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
                    style={{ background: "rgba(29,78,216,0.08)", color: "#1D4ED8", border: "1px solid rgba(29,78,216,0.15)" }}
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
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl text-xs font-bold uppercase tracking-wider py-3 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:bg-zinc-100 active:translate-y-0 active:scale-[0.98]"
                    style={{ background: "rgba(100,116,139,0.08)", color: "#475569", border: "1px solid rgba(100,116,139,0.15)" }}
                  >
                    <Printer className="h-4 w-4" /> Print Bill
                  </button>
                </div>
              </div>

              {/* Right Column: Provisional Bill Visual */}
              <div className="rounded-xl overflow-visible shadow-lg p-4 md:p-6 relative" style={{ background: "#ffffff", border: "1px solid #e2e8f0" }}>
                {/* Print Invoice Frame Container */}
                <div
                  id="print-receipt-section"
                  className="font-sans"
                  style={{
                    background: "#ffffff",
                    color: "#0f172a",
                    padding: "16px 20px 28px 20px",
                    lineHeight: 1.5
                  }}
                >
                  {/* Bill header */}
                  <div style={{ textAlign: "center", paddingBottom: "14px", borderBottom: "1px solid #e2e8f0" }}>
                    <img src={HOTEL_LOGO_BASE64} alt="Hotel Devang Logo" style={{ height: "42px", width: "42px", objectFit: "contain", margin: "0 auto 6px", display: "block" }} />
                    <span style={{ fontFamily: "Georgia, serif", fontSize: "1.25rem", fontWeight: 800, color: "#880000", letterSpacing: "1.5px", display: "block" }}>HOTEL DEVANG</span>
                    <span style={{ fontFamily: "monospace", fontSize: "9px", color: "#64748b", fontWeight: 600, display: "block", marginTop: "2px" }}>GSTIN: 24AADFH4542D2ZU</span>
                    <span style={{ fontSize: "9px", textTransform: "uppercase", letterSpacing: "0.5px", color: "#64748b", fontWeight: 600, display: "block", marginTop: "2px" }}>OPP CIRCUIT HOUSE, HOSPITAL RD, DWARKA, GUJARAT 361335</span>
                    <span style={{ fontFamily: "monospace", fontSize: "10px", color: "#64748b", display: "block", marginTop: "3px" }}>Ph: +91 98244 02132</span>

                    <div style={{ borderTop: "1.5px solid rgba(136,0,0,0.25)", borderBottom: "1.5px solid rgba(136,0,0,0.25)", padding: "5px 0", marginTop: "10px", background: "#fff8f8" }}>
                      <span style={{ fontFamily: "Georgia, serif", fontSize: "11px", fontWeight: 800, color: "#880000", letterSpacing: "1px", textTransform: "uppercase", display: "block" }}>PROVISIONAL BILL</span>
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
                    <span style={{ fontSize: "10.5px", fontWeight: 800, color: "#880000", textTransform: "uppercase", letterSpacing: "1px", display: "block", marginBottom: "8px" }}>BILLING SUMMARY</span>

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
                    const calculatedSubtotal = selectedBooking.rooms && selectedBooking.rooms.length > 0
                      ? selectedBooking.rooms.reduce((acc: number, room: any) => acc + (room.pricePerNight * room.quantity * nights), 0)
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

                        {/* Standard Booking Timings & Policies */}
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
        </div>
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
