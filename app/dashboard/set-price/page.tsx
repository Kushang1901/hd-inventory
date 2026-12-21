"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ConfirmDialog from "@/components/ConfirmDialog";
import { TOTAL_CAPACITIES } from "@/lib/roomTypes";
import {
  Coins,
  Save,
  AlertCircle,
  RefreshCw,
  IndianRupee,
  Calendar,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  Sparkles,
  BedDouble,
  Snowflake,
  Wind,
} from "lucide-react";

type PriceTab = "base" | "seasonal";

export default function SetPricesManagement() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [activeTab, setActiveTab] = useState<PriceTab>("base");

  // Base prices list
  const [pricesList, setPricesList] = useState<any[]>([]);

  // Seasonal Price overrides States
  const [seasonalList, setSeasonalList] = useState<any[]>([]);
  const [loadingSeasonal, setLoadingSeasonal] = useState(false);
  const [addingSeasonal, setAddingSeasonal] = useState(false);
  const [seasonalError, setSeasonalError] = useState("");
  const [seasonalSuccess, setSeasonalSuccess] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  // New seasonal rate form state
  const [newRoomType, setNewRoomType] = useState("Standard");
  const [newSubtype, setNewSubtype] = useState("AC");
  const [newStartDate, setNewStartDate] = useState("");
  const [newEndDate, setNewEndDate] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newReason, setNewReason] = useState("");

  // Flatpickr refs
  const startInputRef = useRef<HTMLInputElement | null>(null);
  const endInputRef = useRef<HTMLInputElement | null>(null);
  const startFpRef = useRef<any>(null);
  const endFpRef = useRef<any>(null);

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

  const fetchPrices = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await fetch("/api/room-prices");
      const data = await res.json();
      if (data.success) {
        setPricesList(data.data || []);
      } else {
        setError(data.error || "Failed to load current prices.");
      }
    } catch {
      setError("Failed to fetch room prices from backend server.");
    } finally {
      setLoading(false);
    }
  };

  const fetchSeasonalPrices = async () => {
    try {
      setLoadingSeasonal(true);
      setSeasonalError("");
      const res = await fetch("/api/seasonal-prices");
      const data = await res.json();
      if (data.success) {
        setSeasonalList(data.data || []);
      } else {
        setSeasonalError(data.error || "Failed to load seasonal price overrides.");
      }
    } catch {
      setSeasonalError("Failed to fetch seasonal price overrides from server.");
    } finally {
      setLoadingSeasonal(false);
    }
  };

  useEffect(() => {
    fetchPrices();
    fetchSeasonalPrices();
  }, []);

  // Initialize Flatpickr whenever the Schedule Override pop-up opens
  useEffect(() => {
    if (!isModalOpen) {
      if (startFpRef.current) {
        startFpRef.current.destroy();
        startFpRef.current = null;
      }
      if (endFpRef.current) {
        endFpRef.current.destroy();
        endFpRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const parseDMY = (datestr: string) => {
      if (datestr && datestr.includes("/")) {
        const parts = datestr.split("/");
        if (parts.length === 3) {
          const day = parseInt(parts[0], 10);
          const month = parseInt(parts[1], 10) - 1;
          const year = parseInt(parts[2], 10);
          const d = new Date(year, month, day);
          if (!isNaN(d.getTime())) return d;
        }
      }
      return new Date(datestr);
    };

    const setupAutoSlash = (element: HTMLInputElement, fpInstance: any) => {
      if (!element) return;
      element.addEventListener("input", function (e: any) {
        const clean = e.target.value.replace(/\D/g, "").slice(0, 8);
        let formatted = "";
        if (clean.length > 0) formatted += clean.slice(0, 2);
        if (clean.length > 2) formatted += "/" + clean.slice(2, 4);
        if (clean.length > 4) formatted += "/" + clean.slice(4, 8);
        e.target.value = formatted;

        if (formatted.length === 10) {
          const parts = formatted.split("/");
          const day = parseInt(parts[0], 10);
          const month = parseInt(parts[1], 10) - 1;
          const year = parseInt(parts[2], 10);
          const d = new Date(year, month, day);
          if (!isNaN(d.getTime()) && year >= 2020) {
            fpInstance.setDate(d, true);
          }
        }
      });
    };

    import("flatpickr").then((module) => {
      if (cancelled || !startInputRef.current || !endInputRef.current) return;
      const fp = module.default;
      import("flatpickr/dist/flatpickr.css");

      const activeStartFp = fp(startInputRef.current, {
        altInput: true,
        altFormat: "d/m/Y",
        dateFormat: "Y-m-d",
        allowInput: true,
        minDate: "today",
        defaultDate: newStartDate || undefined,
        parseDate: parseDMY,
        onChange: (selectedDates, dateStr) => {
          setNewStartDate(dateStr);
          if (endFpRef.current && selectedDates.length > 0) {
            endFpRef.current.set("minDate", dateStr);
          }
        },
      });

      const activeEndFp = fp(endInputRef.current, {
        altInput: true,
        altFormat: "d/m/Y",
        dateFormat: "Y-m-d",
        allowInput: true,
        minDate: newStartDate || "today",
        defaultDate: newEndDate || undefined,
        parseDate: parseDMY,
        onChange: (_selectedDates, dateStr) => {
          setNewEndDate(dateStr);
        },
      });

      startFpRef.current = activeStartFp;
      endFpRef.current = activeEndFp;

      if (activeStartFp.altInput) {
        activeStartFp.altInput.className =
          "w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-800 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100 transition-all cursor-pointer";
        activeStartFp.altInput.placeholder = "dd/mm/yyyy";
        setupAutoSlash(activeStartFp.altInput, activeStartFp);
      }
      if (activeEndFp.altInput) {
        activeEndFp.altInput.className =
          "w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-800 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100 transition-all cursor-pointer";
        activeEndFp.altInput.placeholder = "dd/mm/yyyy";
        setupAutoSlash(activeEndFp.altInput, activeEndFp);
      }
    });

    return () => {
      cancelled = true;
      if (startFpRef.current) {
        startFpRef.current.destroy();
        startFpRef.current = null;
      }
      if (endFpRef.current) {
        endFpRef.current.destroy();
        endFpRef.current = null;
      }
    };
  }, [isModalOpen]);

  const handleAddSeasonal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSeasonalError("");
    setSeasonalSuccess("");

    const priceNum = parseInt(newPrice, 10);
    if (!newStartDate || !newEndDate || isNaN(priceNum) || priceNum < 0) {
      setSeasonalError("Please fill in all override fields correctly.");
      return;
    }

    setAddingSeasonal(true);

    try {
      const res = await fetch("/api/seasonal-prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate: newStartDate,
          endDate: newEndDate,
          roomType: newRoomType,
          subtype: newSubtype,
          price: priceNum,
          reason: newReason,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setSeasonalSuccess("Special rate scheduled successfully!");
        setNewPrice("");
        setNewReason("");
        setNewStartDate("");
        setNewEndDate("");
        setIsModalOpen(false);
        setActiveTab("seasonal");
        fetchSeasonalPrices();
        setTimeout(() => setSeasonalSuccess(""), 4000);
      } else {
        setSeasonalError(data.error || "Failed to schedule special rate.");
      }
    } catch {
      setSeasonalError("Network error scheduling special rate.");
    } finally {
      setAddingSeasonal(false);
    }
  };

  const handleDeleteSeasonal = (id: string) => {
    setConfirmState({
      isOpen: true,
      title: "Delete Special Rate",
      message: "Are you sure you want to delete this special rate override?",
      confirmText: "Delete Override",
      isDestructive: true,
      onConfirm: async () => {
        setSeasonalError("");
        setSeasonalSuccess("");
        try {
          const res = await fetch(`/api/seasonal-prices?id=${id}`, {
            method: "DELETE",
          });
          const data = await res.json();
          if (data.success) {
            setSeasonalSuccess("Price override successfully deleted!");
            fetchSeasonalPrices();
            setTimeout(() => setSeasonalSuccess(""), 4000);
          } else {
            setSeasonalError(data.error || "Failed to delete price override.");
          }
        } catch {
          setSeasonalError("Network error deleting price override.");
        }
      },
    });
  };

  const handlePriceChange = (roomType: string, subtype: string, value: string) => {
    const numericVal = value === "" ? 0 : parseInt(value, 10);
    if (isNaN(numericVal)) return;

    setPricesList((prev) =>
      prev.map((item) =>
        item.roomType === roomType && item.subtype === subtype
          ? { ...item, price: numericVal }
          : item
      )
    );
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const res = await fetch("/api/room-prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prices: pricesList }),
      });
      const data = await res.json();
      if (data.success) {
        setSuccess("Room prices successfully updated in database!");
        setTimeout(() => setSuccess(""), 4000);
      } else {
        setError(data.error || "Failed to save prices.");
      }
    } catch {
      setError("An unexpected network error occurred while saving.");
    } finally {
      setSaving(false);
    }
  };

  const roomTypesOrder = ["Standard", "Deluxe", "Super Deluxe", "Suite"] as const;
  const groupedPrices = useMemo(() => {
    return roomTypesOrder.reduce((acc: any, type) => {
      acc[type] = pricesList.filter((p) => p.roomType === type);
      return acc;
    }, {});
  }, [pricesList]);

  const getRoomName = (type: string) => {
    switch (type) {
      case "Standard":
        return "Standard Room";
      case "Deluxe":
        return "Deluxe Room";
      case "Super Deluxe":
        return "Super Deluxe Room";
      case "Suite":
        return "Executive Suite";
      default:
        return `${type} Room`;
    }
  };

  const getDurationDays = (sIso: string, eIso: string) => {
    const s = sIso.substring(0, 10).split("-").map(Number);
    const e = eIso.substring(0, 10).split("-").map(Number);
    const diff = Date.UTC(e[0], e[1] - 1, e[2]) - Date.UTC(s[0], s[1] - 1, s[2]);
    return Math.max(1, Math.round(diff / (1000 * 60 * 60 * 24)) + 1);
  };

  return (
    <div className="space-y-6 animate-fadeIn text-slate-700">
      {/* ── Command Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col gap-1">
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
            <Coins className="h-6 w-6 shrink-0" style={{ color: "#DC2626" }} />
            <span>Room Price Controller</span>
          </h1>
          <p className="text-xs md:text-sm text-slate-500">
            Manage default room tariffs and schedule special festival or seasonal rate overrides.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => {
              fetchPrices();
              fetchSeasonalPrices();
            }}
            className="rounded-xl p-2.5 px-3.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
            type="button"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSeasonalError("");
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl font-semibold px-4 py-2.5 text-xs tracking-wider uppercase transition cursor-pointer text-white active:scale-95"
            style={{
              background: "linear-gradient(135deg, #1E3A8A 0%, #DC2626 100%)",
              boxShadow: "0 4px 14px rgba(30,58,138,0.22)",
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Add Special Rate</span>
          </button>
        </div>
      </div>

      {/* ── Segmented View Tabs ── */}
      <div
        className="rounded-2xl p-2 inline-flex flex-wrap gap-1.5"
        style={{
          background: "white",
          border: "1px solid rgba(29,78,216,0.1)",
          boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab("base")}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer"
          style={
            activeTab === "base"
              ? {
                  background: "linear-gradient(135deg, #0D1B4A, #1E3A8A)",
                  color: "white",
                  boxShadow: "0 2px 10px rgba(13,27,74,0.2)",
                }
              : { color: "#64748B" }
          }
        >
          <BedDouble className="h-3.5 w-3.5" />
          <span>Base Room Tariffs</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("seasonal")}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer"
          style={
            activeTab === "seasonal"
              ? {
                  background: "linear-gradient(135deg, #0D1B4A, #1E3A8A)",
                  color: "white",
                  boxShadow: "0 2px 10px rgba(13,27,74,0.2)",
                }
              : { color: "#64748B" }
          }
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Festival & Special Rates</span>
          <span
            className="rounded-full px-1.5 py-0.2 text-[9px] font-bold"
            style={
              activeTab === "seasonal"
                ? { background: "rgba(255,255,255,0.2)", color: "white" }
                : { background: "#F1F5F9", color: "#475569" }
            }
          >
            {seasonalList.length}
          </span>
        </button>
      </div>

      {/* Inline Feedback Banners */}
      {error && (
        <div
          className="rounded-xl border p-3.5 flex items-center gap-2 text-xs"
          style={{ borderColor: "rgba(220,38,38,0.2)", background: "rgba(220,38,38,0.05)", color: "#DC2626" }}
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div
          className="rounded-xl border p-3.5 flex items-center gap-2 text-xs font-medium"
          style={{ borderColor: "rgba(5,150,105,0.2)", background: "rgba(5,150,105,0.06)", color: "#059669" }}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}
      {seasonalSuccess && (
        <div
          className="rounded-xl border p-3.5 flex items-center gap-2 text-xs font-medium"
          style={{ borderColor: "rgba(5,150,105,0.2)", background: "rgba(5,150,105,0.06)", color: "#059669" }}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{seasonalSuccess}</span>
        </div>
      )}

      {loading ? (
        <div
          className="rounded-2xl p-20 text-center"
          style={{ background: "white", border: "1px solid rgba(29,78,216,0.1)" }}
        >
          <div
            className="relative mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-transparent"
            style={{ borderTopColor: "#DC2626", borderRightColor: "#1D4ED8" }}
          />
          <p className="text-slate-400 text-xs">Loading room pricing catalog...</p>
        </div>
      ) : activeTab === "base" ? (
        /* ── TAB 1: BASE ROOM TARIFFS ── */
        <form onSubmit={handleFormSubmit} className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            {roomTypesOrder.map((type, idx) => {
              const items = groupedPrices[type] || [];
              if (items.length === 0) return null;
              const accentColor = idx % 2 === 0 ? "#1D4ED8" : "#DC2626";
              const capacity = TOTAL_CAPACITIES[type];

              return (
                <div
                  key={type}
                  className="relative overflow-hidden rounded-2xl bg-white border p-5 space-y-4"
                  style={{
                    borderColor: "rgba(29,78,216,0.1)",
                    boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
                  }}
                >
                  <div className="absolute top-0 left-0 right-0 h-1" style={{ background: accentColor }} />

                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 pt-1">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="h-9 w-9 rounded-xl flex items-center justify-center"
                        style={{
                          background: idx % 2 === 0 ? "rgba(29,78,216,0.08)" : "rgba(220,38,38,0.08)",
                          color: accentColor,
                        }}
                      >
                        <BedDouble className="h-4.5 w-4.5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-base" style={{ fontFamily: "Georgia, serif" }}>
                          {getRoomName(type)}
                        </h3>
                        <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                          {capacity} Total Units
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {items.map((item: any) => {
                      const isAC = item.subtype === "AC";
                      const withGst = Math.round((item.price || 0) * 1.05);
                      return (
                        <div
                          key={item.subtype}
                          className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 flex items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0"
                              style={{
                                background: isAC ? "rgba(29,78,216,0.1)" : "rgba(100,116,139,0.12)",
                                color: isAC ? "#1D4ED8" : "#475569",
                              }}
                            >
                              {isAC ? <Snowflake className="h-4 w-4" /> : <Wind className="h-4 w-4" />}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-800">
                                {isAC ? "AC Room" : "Non-AC Room"}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                ≈ ₹{withGst.toLocaleString("en-IN")} incl. 5% GST
                              </div>
                            </div>
                          </div>

                          <div className="relative w-32 shrink-0">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                              <IndianRupee className="h-3.5 w-3.5" />
                            </span>
                            <input
                              type="number"
                              required
                              min="0"
                              value={item.price || ""}
                              onChange={(e) => handlePriceChange(item.roomType, item.subtype, e.target.value)}
                              className="w-full text-right rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-2 text-sm font-bold text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 transition"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Save Bar */}
          <div
            className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{
              background: "white",
              borderColor: "rgba(29,78,216,0.12)",
              boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
            }}
          >
            <p className="text-xs text-slate-500">
              Updated base tariffs reflect immediately across online bookings and room pricing checks.
            </p>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl font-bold px-6 py-3 text-xs tracking-wider uppercase transition cursor-pointer text-white disabled:opacity-50 inline-flex items-center justify-center gap-2 shrink-0 active:scale-95"
              style={{
                background: "linear-gradient(135deg, #1E3A8A 0%, #DC2626 100%)",
                boxShadow: "0 4px 14px rgba(30,58,138,0.22)",
              }}
            >
              {saving ? (
                <>
                  <div className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-white" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>Save Price Settings</span>
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        /* ── TAB 2: FESTIVAL & SPECIAL RATES ── */
        <div className="space-y-4">
          {seasonalError && (
            <div
              className="rounded-xl border p-3.5 flex items-center gap-2 text-xs"
              style={{ borderColor: "rgba(220,38,38,0.2)", background: "rgba(220,38,38,0.05)", color: "#DC2626" }}
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{seasonalError}</span>
            </div>
          )}

          {loadingSeasonal ? (
            <div
              className="rounded-2xl p-16 text-center"
              style={{ background: "white", border: "1px solid rgba(29,78,216,0.1)" }}
            >
              <div
                className="relative mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-transparent"
                style={{ borderTopColor: "#DC2626", borderRightColor: "#1D4ED8" }}
              />
              <p className="text-xs text-slate-400">Loading scheduled rate overrides...</p>
            </div>
          ) : seasonalList.length === 0 ? (
            <div
              className="rounded-2xl p-16 text-center space-y-3"
              style={{ background: "white", border: "1px dashed #CBD5E1" }}
            >
              <div
                className="mx-auto h-12 w-12 rounded-2xl flex items-center justify-center"
                style={{ background: "rgba(29,78,216,0.06)", color: "#1D4ED8" }}
              >
                <Calendar className="h-6 w-6" />
              </div>
              <p className="text-sm font-bold text-slate-700" style={{ fontFamily: "Georgia, serif" }}>
                No special or festival rates scheduled
              </p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Schedule temporary rate overrides for peaks like Janmashtami, Diwali, or weekends. Rates automatically revert afterward.
              </p>
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
                style={{ background: "linear-gradient(135deg, #1E3A8A 0%, #DC2626 100%)" }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Schedule First Rate</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {seasonalList.map((item) => {
                const startStr = new Date(item.startDate).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  timeZone: "UTC",
                });
                const endStr = new Date(item.endDate).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  timeZone: "UTC",
                });
                const days = getDurationDays(item.startDate, item.endDate);

                return (
                  <div
                    key={item.id || item._id}
                    className="relative overflow-hidden rounded-2xl bg-white border p-4 sm:p-5 pl-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    style={{
                      borderColor: "rgba(29,78,216,0.1)",
                      boxShadow: "0 4px 18px rgba(13,27,74,0.05)",
                    }}
                  >
                    <span className="absolute left-0 top-0 bottom-0 w-1.5" style={{ background: "#DC2626" }} />

                    <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-slate-900">{getRoomName(item.roomType)}</span>
                          <span
                            className="inline-flex rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                            style={{
                              background: item.subtype === "AC" ? "rgba(29,78,216,0.08)" : "#F1F5F9",
                              color: item.subtype === "AC" ? "#1D4ED8" : "#475569",
                            }}
                          >
                            {item.subtype}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {startStr} &rarr; {endStr}
                          <span className="ml-2 text-[10px] font-bold text-slate-400">
                            ({days} {days === 1 ? "day" : "days"})
                          </span>
                        </p>
                      </div>

                      {item.reason && (
                        <span className="text-xs text-slate-500 sm:border-l sm:border-slate-100 sm:pl-4 italic truncate max-w-xs">
                          &ldquo;{item.reason}&rdquo;
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
                      <div className="text-left md:text-right">
                        <div className="text-base font-bold" style={{ color: "#DC2626", fontFamily: "Georgia, serif" }}>
                          ₹{item.price.toLocaleString("en-IN")}
                        </div>
                        <div className="text-[10px] text-slate-400">per night</div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteSeasonal(item.id || item._id)}
                        className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-500 transition cursor-pointer"
                        title="Delete Override"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Portaled Pop-Up Modal: Schedule Special Rate ── */}
      {isModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:pb-12 overflow-y-auto backdrop-blur-sm"
            style={{ background: "rgba(13,27,74,0.45)" }}
            onClick={() => setIsModalOpen(false)}
          >
            <div
              className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden animate-scaleUp"
              style={{ border: "1px solid rgba(29,78,216,0.14)" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3
                    className="text-lg font-bold flex items-center gap-2"
                    style={{ color: "#0F172A", fontFamily: "Georgia, serif" }}
                  >
                    <Sparkles className="h-4.5 w-4.5" style={{ color: "#DC2626" }} />
                    <span>Schedule Special Rate</span>
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">Override room pricing for a festival or peak period.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleAddSeasonal} className="p-6 space-y-4 text-xs">
                {seasonalError && (
                  <div
                    className="rounded-xl border p-3 flex items-center gap-2"
                    style={{ borderColor: "rgba(220,38,38,0.2)", background: "rgba(220,38,38,0.05)", color: "#DC2626" }}
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{seasonalError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "#1E3A8A" }}>
                      Room Type
                    </label>
                    <select
                      value={newRoomType}
                      onChange={(e) => {
                        setNewRoomType(e.target.value);
                        if (e.target.value === "Suite") setNewSubtype("AC");
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-bold text-slate-800 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100 cursor-pointer"
                    >
                      <option value="Standard">Standard Room</option>
                      <option value="Deluxe">Deluxe Room</option>
                      <option value="Super Deluxe">Super Deluxe</option>
                      <option value="Suite">Executive Suite</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "#1E3A8A" }}>
                      AC / Non-AC
                    </label>
                    <select
                      value={newSubtype}
                      onChange={(e) => setNewSubtype(e.target.value)}
                      disabled={newRoomType === "Suite"}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-bold text-slate-800 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100 cursor-pointer disabled:opacity-50"
                    >
                      <option value="AC">AC</option>
                      {newRoomType !== "Suite" && <option value="Non-AC">Non-AC</option>}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "#1E3A8A" }}>
                      Start Date
                    </label>
                    <input ref={startInputRef} type="text" required placeholder="dd/mm/yyyy" style={{ display: "none" }} />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "#1E3A8A" }}>
                      End Date (Incl.)
                    </label>
                    <input ref={endInputRef} type="text" required placeholder="dd/mm/yyyy" style={{ display: "none" }} />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "#1E3A8A" }}>
                    Special Price per Night
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                      <IndianRupee className="h-3.5 w-3.5" />
                    </span>
                    <input
                      type="number"
                      required
                      min="0"
                      placeholder="e.g. 2500"
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-4 py-2.5 font-bold text-slate-800 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "#1E3A8A" }}>
                    Reason / Festival Note
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Janmashtami Peak Rate"
                    value={newReason}
                    onChange={(e) => setNewReason(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-800 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="flex gap-2.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold px-4 py-2.5 text-xs uppercase tracking-wider cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addingSeasonal}
                    className="flex-1 rounded-xl font-bold py-2.5 text-xs uppercase tracking-wider text-white cursor-pointer disabled:opacity-50"
                    style={{
                      background: "linear-gradient(135deg, #1E3A8A 0%, #DC2626 100%)",
                      boxShadow: "0 2px 10px rgba(30,58,138,0.22)",
                    }}
                  >
                    {addingSeasonal ? "Scheduling..." : "Schedule Rate"}
                  </button>
                </div>
              </form>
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
    </div>
  );
}
