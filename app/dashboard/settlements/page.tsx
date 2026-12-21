"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Landmark,
  IndianRupee,
  Search,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  X,
  Info,
  CreditCard,
} from "lucide-react";

type BookingDetail = {
  bookingId: string;
  guestName: string;
  checkIn: string;
  checkOut: string;
  status: string;
  totalAmount: number;
  paidAmount: number;
};

type PaymentRecord = {
  id: string;
  amount: number;
  fee?: number;
  tax?: number;
  status: string;
  method: string;
  email: string;
  contact: string;
  created_at: number;
  settlement_id: string | null;
  booking: BookingDetail | null;
};

type SettlementRecord = {
  id: string;
  amount: number;
  status: string;
  fees: number;
  tax: number;
  utr: string;
  created_at: number;
};

type SummaryStats = {
  pendingSettlement: number;
  totalSettled: number;
  netReceivedInBank: number;
  totalOnlineRevenue: number;
  totalFees: number;
  totalTax: number;
  pendingCount: number;
};

export default function SettlementsPage() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<SummaryStats>({
    pendingSettlement: 0,
    totalSettled: 0,
    netReceivedInBank: 0,
    totalOnlineRevenue: 0,
    totalFees: 0,
    totalTax: 0,
    pendingCount: 0,
  });
  const [settlements, setSettlements] = useState<SettlementRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [activeTab, setActiveTab] = useState<"settlements" | "transactions">("settlements");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modal State for Settlement Detail
  const [selectedSettlement, setSelectedSettlement] = useState<SettlementRecord | null>(null);
  const [settlementPayments, setSettlementPayments] = useState<PaymentRecord[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState("");

  const fetchData = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/settlements");
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Failed to load settlement details");
      if (resData.success) {
        setSettlements(resData.data.settlements || []);
        setPayments(resData.data.payments || []);
        setSummary(resData.data.summary);
      } else {
        throw new Error(resData.error || "Server failed to process settlements");
      }
    } catch (err: any) {
      setError(err.message || "An error occurred while connecting to Razorpay.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenSettlementDetails = async (settlement: SettlementRecord) => {
    setSelectedSettlement(settlement);
    setLoadingDetails(true);
    setDetailsError("");
    setSettlementPayments([]);
    try {
      const res = await fetch(`/api/settlements?settlementId=${settlement.id}`);
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Failed to load settlement transactions");
      if (resData.success) {
        setSettlementPayments(resData.data || []);
      } else {
        throw new Error(resData.error || "Server failed to retrieve transactions");
      }
    } catch (err: any) {
      setDetailsError(err.message || "Failed to retrieve transaction breakdown.");
    } finally {
      setLoadingDetails(false);
    }
  };

  const formatTimestamp = (ts: number) =>
    new Date(ts * 1000).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });

  const settledPct = useMemo(() => {
    if (!summary.totalOnlineRevenue) return 0;
    return Math.min(100, Math.round((summary.netReceivedInBank / summary.totalOnlineRevenue) * 100));
  }, [summary]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return payments.filter((pay) => {
      const matchesSearch =
        pay.id.toLowerCase().includes(q) ||
        (pay.settlement_id && pay.settlement_id.toLowerCase().includes(q)) ||
        (pay.booking?.guestName && pay.booking.guestName.toLowerCase().includes(q)) ||
        (pay.booking?.bookingId && pay.booking.bookingId.toLowerCase().includes(q)) ||
        pay.email.toLowerCase().includes(q) ||
        pay.contact.includes(searchQuery);

      if (statusFilter === "all") return matchesSearch;
      if (statusFilter === "settled") return matchesSearch && pay.settlement_id !== null;
      if (statusFilter === "pending") return matchesSearch && pay.settlement_id === null && pay.status === "captured";
      if (statusFilter === "refunded") return matchesSearch && pay.status === "refunded";
      return matchesSearch;
    });
  }, [payments, searchQuery, statusFilter]);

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
          <p className="text-sm font-medium text-slate-500">Fetching Razorpay Settlement Data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* ── Command Header ── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
            <Landmark className="h-6 w-6 shrink-0" style={{ color: "#DC2626" }} />
            <span>Payment Settlements</span>
          </h1>
          <p className="text-xs md:text-sm mt-1 text-slate-500">
            Track online Razorpay collections, fees, and settled bank payouts.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div
            className="text-xs font-semibold px-3 py-2 rounded-full flex items-center gap-1.5"
            style={{
              background: "rgba(16,185,129,0.1)",
              border: "1px solid rgba(16,185,129,0.22)",
              color: "#059669",
            }}
          >
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Razorpay Live
          </div>

          <button
            onClick={() => fetchData(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider px-4 py-2.5 rounded-xl cursor-pointer transition text-white active:scale-95 disabled:opacity-60"
            style={{
              background: "linear-gradient(135deg, #1E3A8A, #DC2626)",
              boxShadow: "0 4px 14px rgba(30,58,138,0.2)",
            }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Syncing..." : "Sync Razorpay"}
          </button>
        </div>
      </div>

      {error ? (
        <div
          className="rounded-2xl p-6 text-center max-w-xl mx-auto mt-6"
          style={{
            background: "#FFF5F5",
            border: "1px solid rgba(220,38,38,0.2)",
            color: "#DC2626",
          }}
        >
          <AlertCircle className="h-10 w-10 mx-auto mb-3" />
          <h3 className="text-lg font-semibold mb-1">Razorpay Connection Error</h3>
          <p className="text-sm opacity-80 mb-4">{error}</p>
          <div className="text-left text-xs bg-white/80 p-4 rounded-xl space-y-2 text-slate-700 border border-red-100">
            <p className="font-bold flex items-center gap-1.5 text-slate-800">
              <Info className="h-3.5 w-3.5 text-slate-500" /> Troubleshooting checklist:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Confirm your internet connection is active.</li>
              <li>
                Verify that <code>RAZORPAY_KEY_ID</code> and <code>RAZORPAY_KEY_SECRET</code> in <code>.env</code> are valid.
              </li>
              <li>Ensure your Razorpay account has permissions to fetch transactions and settlements.</li>
            </ul>
          </div>
        </div>
      ) : (
        <>
          {/* ── KPI Summary Strip ── */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div
              className="rounded-2xl p-5 bg-white border flex flex-col justify-between gap-2.5"
              style={{ borderColor: "rgba(217,119,6,0.16)", boxShadow: "0 4px 20px rgba(13,27,74,0.04)" }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Unsettled</span>
                <div className="p-2 bg-amber-50 rounded-xl text-amber-500">
                  <Clock className="h-4 w-4" />
                </div>
              </div>
              <div>
                <div className="text-2xl font-bold text-slate-900" style={{ fontFamily: "Georgia, serif" }}>
                  ₹{summary.pendingSettlement.toLocaleString("en-IN")}
                </div>
                <p className="text-[10px] text-amber-600 font-semibold mt-1">
                  {summary.pendingCount} bookings pending payout
                </p>
              </div>
            </div>

            <div
              className="rounded-2xl p-5 bg-white border flex flex-col justify-between gap-2.5"
              style={{ borderColor: "rgba(5,150,105,0.16)", boxShadow: "0 4px 20px rgba(13,27,74,0.04)" }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Net Settled</span>
                <div className="p-2 bg-emerald-50 rounded-xl text-emerald-500">
                  <Landmark className="h-4 w-4" />
                </div>
              </div>
              <div>
                <div className="text-2xl font-bold text-slate-900" style={{ fontFamily: "Georgia, serif" }}>
                  ₹{summary.netReceivedInBank.toLocaleString("en-IN")}
                </div>
                <div className="mt-1.5 space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${settledPct}%` }} />
                  </div>
                  <p className="text-[10px] text-emerald-600 font-semibold">{settledPct}% settled to bank</p>
                </div>
              </div>
            </div>

            <div
              className="rounded-2xl p-5 bg-white border flex flex-col justify-between gap-2.5"
              style={{ borderColor: "rgba(29,78,216,0.14)", boxShadow: "0 4px 20px rgba(13,27,74,0.04)" }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Gross Online</span>
                <div className="p-2 bg-blue-50 rounded-xl text-blue-600">
                  <IndianRupee className="h-4 w-4" />
                </div>
              </div>
              <div>
                <div className="text-2xl font-bold text-slate-900" style={{ fontFamily: "Georgia, serif" }}>
                  ₹{summary.totalOnlineRevenue.toLocaleString("en-IN")}
                </div>
                <p className="text-[10px] text-blue-600 font-semibold mt-1">Advance pre-payments</p>
              </div>
            </div>

            <div
              className="rounded-2xl p-5 bg-white border flex flex-col justify-between gap-2.5"
              style={{ borderColor: "rgba(220,38,38,0.14)", boxShadow: "0 4px 20px rgba(13,27,74,0.04)" }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Commission</span>
                <div className="p-2 bg-rose-50 rounded-xl text-rose-500">
                  <Info className="h-4 w-4" />
                </div>
              </div>
              <div>
                <div className="text-2xl font-bold text-slate-900" style={{ fontFamily: "Georgia, serif" }}>
                  ₹{Number((summary.totalFees + summary.totalTax).toFixed(2)).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                </div>
                <p className="text-[10px] text-rose-500 font-semibold mt-1">
                  Fees ₹{Number(summary.totalFees.toFixed(2))} &middot; GST ₹{Number(summary.totalTax.toFixed(2))}
                </p>
              </div>
            </div>
          </div>

          {/* ── Segmented Tabs + Search Bar ── */}
          <div
            className="rounded-2xl p-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
            style={{
              background: "white",
              border: "1px solid rgba(29,78,216,0.1)",
              boxShadow: "0 4px 20px rgba(13,27,74,0.04)",
            }}
          >
            <div className="inline-flex rounded-xl bg-slate-50 p-1 border border-slate-100 self-start">
              <button
                onClick={() => setActiveTab("settlements")}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer"
                style={
                  activeTab === "settlements"
                    ? { background: "white", color: "#1E3A8A", boxShadow: "0 2px 6px rgba(13,27,74,0.08)" }
                    : { color: "#64748B" }
                }
              >
                <Landmark className="h-3.5 w-3.5" />
                Bank Payout Batches ({settlements.length})
              </button>
              <button
                onClick={() => setActiveTab("transactions")}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer"
                style={
                  activeTab === "transactions"
                    ? { background: "white", color: "#1E3A8A", boxShadow: "0 2px 6px rgba(13,27,74,0.08)" }
                    : { color: "#64748B" }
                }
              >
                <CreditCard className="h-3.5 w-3.5" />
                Transactions ({payments.length})
              </button>
            </div>

            {activeTab === "transactions" && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1 sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search guest, booking ID, payment..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-600"
                  />
                </div>
                <div className="inline-flex rounded-xl bg-slate-50 p-1 border border-slate-100">
                  {[
                    { id: "all", label: "All" },
                    { id: "settled", label: "Settled" },
                    { id: "pending", label: "Pending" },
                    { id: "refunded", label: "Refunded" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setStatusFilter(tab.id)}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer"
                      style={{
                        background: statusFilter === tab.id ? "#1E3A8A" : "transparent",
                        color: statusFilter === tab.id ? "white" : "#64748B",
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ── TAB 1: BANK PAYOUT BATCH CARDS ── */}
          {activeTab === "settlements" ? (
            settlements.length === 0 ? (
              <div
                className="rounded-2xl p-16 text-center text-sm text-slate-400"
                style={{ background: "white", border: "1px dashed #CBD5E1" }}
              >
                No bank settlements recorded yet on this account.
              </div>
            ) : (
              <div className="space-y-3">
                {settlements.map((settle) => {
                  const gross = settle.amount + settle.fees + settle.tax;
                  const processed = settle.status === "processed";
                  return (
                    <div
                      key={settle.id}
                      onClick={() => handleOpenSettlementDetails(settle)}
                      className="relative overflow-hidden rounded-2xl bg-white border p-4 sm:p-5 pl-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 cursor-pointer transition hover:translate-x-0.5 hover:border-blue-200"
                      style={{
                        borderColor: "rgba(29,78,216,0.1)",
                        boxShadow: "0 4px 18px rgba(13,27,74,0.05)",
                      }}
                    >
                      <span
                        className="absolute left-0 top-0 bottom-0 w-1.5"
                        style={{ background: processed ? "#059669" : "#D97706" }}
                      />

                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-slate-900">{formatTimestamp(settle.created_at)}</span>
                          <span
                            className="inline-flex rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                            style={{
                              background: processed ? "rgba(16,185,129,0.1)" : "rgba(245,158,11,0.1)",
                              color: processed ? "#059669" : "#D97706",
                            }}
                          >
                            {settle.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 flex-wrap text-[11px] font-mono text-slate-500">
                          <span>ID: {settle.id}</span>
                          <span>
                            UTR: {settle.utr || <span className="italic text-slate-400">Processing</span>}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-5 shrink-0">
                        <div className="text-right">
                          <div className="text-[10px] uppercase font-bold text-slate-400">Gross</div>
                          <div className="text-xs font-semibold text-slate-600">₹{gross.toFixed(2)}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10px] uppercase font-bold text-slate-400">Fees + GST</div>
                          <div className="text-xs font-semibold text-rose-500">
                            -₹{(settle.fees + settle.tax).toFixed(2)}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10px] uppercase font-bold text-emerald-600">Net Credited</div>
                          <div className="text-base font-bold text-emerald-600" style={{ fontFamily: "Georgia, serif" }}>
                            ₹{settle.amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenSettlementDetails(settle);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-100 px-3.5 py-2 rounded-xl cursor-pointer transition"
                        >
                          <span>Breakdown</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            /* ── TAB 2: TRANSACTIONS LIST ── */
            filteredPayments.length === 0 ? (
              <div
                className="rounded-2xl p-16 text-center text-sm text-slate-400"
                style={{ background: "white", border: "1px dashed #CBD5E1" }}
              >
                No transactions found matching your filter criteria.
              </div>
            ) : (
              <div
                className="rounded-2xl bg-white border overflow-hidden"
                style={{
                  borderColor: "rgba(29,78,216,0.1)",
                  boxShadow: "0 4px 20px rgba(13,27,74,0.04)",
                }}
              >
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/70">
                        <th className="py-3.5 px-4">Date & Payment ID</th>
                        <th className="py-3.5 px-4">Guest / Booking</th>
                        <th className="py-3.5 px-4">Method</th>
                        <th className="py-3.5 px-4 text-right">Amount</th>
                        <th className="py-3.5 px-4 text-right">Commission</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4">Payout Ref</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredPayments.map((pay) => (
                        <tr key={pay.id} className="hover:bg-blue-50/30 transition-colors">
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-semibold text-slate-800">{formatTimestamp(pay.created_at)}</div>
                            <div className="font-mono text-[10px] text-slate-400 mt-0.5">{pay.id}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            {pay.booking ? (
                              <div>
                                <div className="font-bold text-slate-800">{pay.booking.guestName}</div>
                                <div className="text-[10px] font-mono text-blue-600">{pay.booking.bookingId}</div>
                              </div>
                            ) : (
                              <span className="text-slate-400 italic">External Deposit</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-bold uppercase text-slate-500">{pay.method}</td>
                          <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                            ₹{pay.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3.5 px-4 text-right font-semibold text-rose-500">
                            -₹{(pay.fee || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-3.5 px-4">
                            {pay.status === "refunded" ? (
                              <span className="inline-flex rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase bg-rose-50 text-rose-600 border border-rose-100">
                                Refunded
                              </span>
                            ) : pay.settlement_id ? (
                              <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase bg-emerald-50 text-emerald-600 border border-emerald-100">
                                <CheckCircle2 className="h-3 w-3" /> In Bank
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase bg-amber-50 text-amber-600 border border-amber-100">
                                <Clock className="h-3 w-3" /> Pending
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[10px] text-slate-400">
                            {pay.settlement_id || <span className="italic text-slate-300">Awaiting</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          )}
        </>
      )}

      {/* ── Portaled Modal: Settlement Breakdown ── */}
      {selectedSettlement &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setSelectedSettlement(null)}
          >
            <div
              className="relative w-full max-w-5xl bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[88vh] border animate-scaleUp"
              style={{ borderColor: "rgba(29,78,216,0.12)" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="px-6 py-5 flex items-center justify-between text-white shrink-0"
                style={{
                  background: "linear-gradient(135deg, #0D1B4A 0%, #132254 50%, #1E3A8A 100%)",
                  borderBottom: "3px solid #DC2626",
                }}
              >
                <div>
                  <h3 className="text-lg font-bold flex items-center gap-2" style={{ fontFamily: "Georgia, serif" }}>
                    <Landmark className="h-5 w-5 text-blue-300" />
                    Settlement Details:{" "}
                    <span className="font-mono text-blue-200 text-sm select-all">{selectedSettlement.id}</span>
                  </h3>
                  <p className="text-xs text-blue-100/80 mt-1">
                    Processed on {formatTimestamp(selectedSettlement.created_at)}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedSettlement(null)}
                  className="p-2 rounded-xl bg-white/10 text-white hover:bg-white/20 transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto flex-1 space-y-5 bg-slate-50/50">
                <div className="grid gap-3.5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">UTR Reference</span>
                    <div className="mt-1.5 font-mono text-sm font-bold text-slate-800 break-all select-all">
                      {selectedSettlement.utr || "Pending Payout"}
                    </div>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Gross Settled</span>
                    <div className="mt-1.5 text-lg font-bold text-slate-800">
                      ₹{(selectedSettlement.amount + selectedSettlement.fees + selectedSettlement.tax).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Commission</span>
                    <div className="mt-1.5 text-lg font-bold text-rose-600">
                      -₹{(selectedSettlement.fees + selectedSettlement.tax).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div className="bg-emerald-50/40 p-4 rounded-xl border border-emerald-100 shadow-sm">
                    <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Credited to Bank</span>
                    <div className="mt-1.5 text-lg font-black text-emerald-700">
                      ₹{selectedSettlement.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h4 className="text-xs font-bold uppercase text-slate-500 tracking-wider">
                      Payments Included In This Payout
                    </h4>
                    <span className="text-[10px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md">
                      {settlementPayments.length} {settlementPayments.length === 1 ? "Transaction" : "Transactions"}
                    </span>
                  </div>

                  {loadingDetails ? (
                    <div className="py-12 text-center">
                      <div className="mx-auto mb-3 h-8 w-8 rounded-full border-2 border-slate-200 border-t-blue-600 animate-spin" />
                      <span className="text-xs text-slate-500">Loading breakdown...</span>
                    </div>
                  ) : detailsError ? (
                    <div className="py-6 text-center text-rose-600 text-xs bg-rose-50 rounded-xl border border-rose-100">
                      {detailsError}
                    </div>
                  ) : settlementPayments.length === 0 ? (
                    <div className="py-10 text-center text-slate-400 text-xs italic bg-slate-50 rounded-xl border border-dashed border-slate-200">
                      No transactions captured under this settlement yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 bg-slate-50 font-bold uppercase text-slate-400 text-[10px]">
                            <th className="py-2.5 px-3">Payment ID</th>
                            <th className="py-2.5 px-3">Guest / Booking</th>
                            <th className="py-2.5 px-3">Method</th>
                            <th className="py-2.5 px-3 text-right">Gross</th>
                            <th className="py-2.5 px-3 text-right">Fee</th>
                            <th className="py-2.5 px-3 text-right">Net</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {settlementPayments.map((pay) => (
                            <tr key={pay.id}>
                              <td className="py-2.5 px-3 font-mono text-slate-500">{pay.id}</td>
                              <td className="py-2.5 px-3">
                                {pay.booking ? (
                                  <div>
                                    <div className="font-bold text-slate-800">{pay.booking.guestName}</div>
                                    <div className="text-[10px] font-mono text-slate-400">{pay.booking.bookingId}</div>
                                  </div>
                                ) : (
                                  <span className="italic text-slate-400">External</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 uppercase font-semibold text-slate-500">{pay.method}</td>
                              <td className="py-2.5 px-3 text-right font-semibold text-slate-800">
                                ₹{pay.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                              </td>
                              <td className="py-2.5 px-3 text-right text-rose-500">
                                -₹{(pay.fee || 0).toFixed(2)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-emerald-600">
                                ₹{(pay.amount - (pay.fee || 0)).toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
