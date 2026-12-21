"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ConfirmDialog from "@/components/ConfirmDialog";
import {
  CalendarOff,
  Plus,
  Trash2,
  AlertCircle,
  Calendar,
  CalendarDays,
  Pencil,
  X,
  Clock,
  Search,
  LayoutList,
  ChevronLeft,
  ChevronRight,
  Building2,
  BedDouble,
  Eye,
  RotateCcw,
} from "lucide-react";

type ScopeFilter = "ALL_SCOPES" | "All" | "Standard" | "Deluxe" | "Super Deluxe" | "Suite";
type ViewMode = "timeline" | "calendar";

const ROOM_SCOPE_OPTIONS = [
  { value: "All", label: "Entire Hotel", sub: "All room categories", icon: Building2 },
  { value: "Standard", label: "Standard", sub: "Standard rooms only", icon: BedDouble },
  { value: "Deluxe", label: "Deluxe", sub: "Deluxe rooms only", icon: BedDouble },
  { value: "Super Deluxe", label: "Super Deluxe", sub: "Super Deluxe only", icon: BedDouble },
  { value: "Suite", label: "Suite", sub: "Suite rooms only", icon: BedDouble },
] as const;

export default function BlockedDatesManagement() {
  const getLocalDateString = (d: Date = new Date()) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const todayStr = useMemo(() => getLocalDateString(), []);

  const [loading, setLoading] = useState(true);
  const [blocks, setBlocks] = useState<any[]>([]);
  const [startDate, setStartDate] = useState(getLocalDateString());
  const [endDate, setEndDate] = useState(getLocalDateString());
  const [roomType, setRoomType] = useState("All");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [selectedPreviewBlock, setSelectedPreviewBlock] = useState<any | null>(null);
  const [autoCleanedCount, setAutoCleanedCount] = useState<number>(0);
  const [successPopup, setSuccessPopup] = useState<{
    mode: "create" | "edit";
    startDate: string;
    endDate: string;
    roomType: string;
    duration: number;
  } | null>(null);

  // New layout & filter states
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("timeline");
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("ALL_SCOPES");
  const [searchQuery, setSearchQuery] = useState("");
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<string | null>(null);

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

  // Flatpickr refs
  const startInputRef = useRef<HTMLInputElement | null>(null);
  const endInputRef = useRef<HTMLInputElement | null>(null);
  const startFpRef = useRef<any>(null);
  const endFpRef = useRef<any>(null);

  const fetchBlocks = async () => {
    try {
      const res = await fetch("/api/blocked-dates");
      const data = await res.json();
      if (data.success) {
        setBlocks(data.data || []);
        if (typeof data.cleanedCount === "number" && data.cleanedCount > 0) {
          setAutoCleanedCount(data.cleanedCount);
        }
      }
    } catch (err) {
      console.error("Failed to fetch blocks", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlocks();
  }, []);

  // Auto-close success popup smoothly after 2.6 seconds
  useEffect(() => {
    if (!successPopup) return;
    const t = setTimeout(() => {
      setSuccessPopup(null);
      setIsDrawerOpen(false);
    }, 2600);
    return () => clearTimeout(t);
  }, [successPopup]);

  // Initialize Flatpickr whenever the popup opens in form mode
  useEffect(() => {
    if (!isDrawerOpen || successPopup) {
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
        defaultDate: startDate || undefined,
        minDate: editingBlockId ? undefined : "today",
        parseDate: parseDMY,
        onChange: (selectedDates: any[], dateStr: string) => {
          setStartDate(dateStr);
          if (endFpRef.current && selectedDates.length > 0) {
            endFpRef.current.set("minDate", selectedDates[0]);
            if (endFpRef.current.selectedDates[0] && endFpRef.current.selectedDates[0] < selectedDates[0]) {
              endFpRef.current.setDate(selectedDates[0], true);
            }
          }
        },
      });

      const activeEndFp = fp(endInputRef.current, {
        altInput: true,
        altFormat: "d/m/Y",
        dateFormat: "Y-m-d",
        allowInput: true,
        defaultDate: endDate || undefined,
        minDate: startDate || (editingBlockId ? undefined : "today"),
        parseDate: parseDMY,
        onChange: (_selectedDates: any[], dateStr: string) => {
          setEndDate(dateStr);
        },
      });

      startFpRef.current = activeStartFp;
      endFpRef.current = activeEndFp;

      if (activeStartFp.altInput) {
        activeStartFp.altInput.className =
          "w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-slate-800 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100 transition-all duration-200";
        activeStartFp.altInput.placeholder = "dd/mm/yyyy";
        setupAutoSlash(activeStartFp.altInput, activeStartFp);
      }
      if (activeEndFp.altInput) {
        activeEndFp.altInput.className =
          "w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-slate-800 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100 transition-all duration-200";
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
  }, [isDrawerOpen, editingBlockId, successPopup]);

  // Sync programmatic state changes back to open Flatpickr instances
  useEffect(() => {
    if (isDrawerOpen) {
      if (startFpRef.current && startDate) startFpRef.current.setDate(startDate, false);
      if (endFpRef.current && endDate) endFpRef.current.setDate(endDate, false);
    }
  }, [startDate, endDate, isDrawerOpen]);

  // Helpers
  const getDatePart = (iso: string) => (iso ? iso.substring(0, 10) : "");

  const getDurationDays = (startIso: string, endIso: string) => {
    const s = getDatePart(startIso);
    const e = getDatePart(endIso);
    if (!s || !e) return 1;
    const [sY, sM, sD] = s.split("-").map(Number);
    const [eY, eM, eD] = e.split("-").map(Number);
    const diff = Date.UTC(eY, eM - 1, eD) - Date.UTC(sY, sM - 1, sD);
    return Math.max(1, Math.round(diff / (1000 * 60 * 60 * 24)) + 1);
  };

  const getBlockStatus = (block: any): "ongoing" | "upcoming" | "past" => {
    const s = getDatePart(block.startDate);
    const e = getDatePart(block.endDate);
    if (todayStr >= s && todayStr <= e) return "ongoing";
    if (s > todayStr) return "upcoming";
    return "past";
  };

  const formatDateUTC = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(iso).toLocaleDateString("en-US", { timeZone: "UTC", ...opts });

  const openCreateDrawer = (prefillDate?: string) => {
    setError("");
    setSuccessPopup(null);
    setEditingBlockId(null);
    const base = prefillDate || getLocalDateString();
    setStartDate(base);
    setEndDate(base);
    setRoomType("All");
    setReason("");
    setIsDrawerOpen(true);
  };

  const openEditDrawer = (block: any) => {
    setError("");
    setSuccessPopup(null);
    setEditingBlockId(block.id || block._id);
    setStartDate(getDatePart(block.startDate));
    setEndDate(getDatePart(block.endDate));
    setRoomType(block.roomType || "All");
    setReason(block.reason || "");
    setIsDrawerOpen(true);
  };

  const closeDrawer = () => {
    setIsDrawerOpen(false);
    setSuccessPopup(null);
    setEditingBlockId(null);
    setError("");
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const url = "/api/blocked-dates";
      const isEdit = Boolean(editingBlockId);
      const method = isEdit ? "PUT" : "POST";
      const bodyPayload = isEdit
        ? { id: editingBlockId, startDate, endDate, roomType, reason }
        : { startDate, endDate, roomType, reason };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });

      const data = await res.json();
      if (data.success) {
        const snapshot = {
          mode: (isEdit ? "edit" : "create") as "create" | "edit",
          startDate,
          endDate,
          roomType,
          duration: getDurationDays(startDate, endDate),
        };
        setStartDate(getLocalDateString());
        setEndDate(getLocalDateString());
        setReason("");
        setRoomType("All");
        setEditingBlockId(null);
        setSuccessPopup(snapshot);
        fetchBlocks();
      } else {
        setError(data.error || "Failed to block dates.");
      }
    } catch {
      setError("An unexpected network error occurred.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveBlock = (id: string) => {
    setConfirmState({
      isOpen: true,
      title: "Remove Date Block",
      message: "Are you sure you want to remove this date block? This will instantly reopen booking for these dates.",
      confirmText: "Lift Block",
      isDestructive: true,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/blocked-dates?id=${id}`, {
            method: "DELETE",
          });
          const data = await res.json();
          if (data.success) {
            fetchBlocks();
          } else {
            alert(data.error || "Failed to remove block");
          }
        } catch {
          alert("Network error unblocking dates");
        }
      },
    });
  };

  // KPI metrics
  const stats = useMemo(() => {
    const entireHotel = blocks.filter((b) => b.roomType === "All").length;
    const roomSpecific = blocks.length - entireHotel;
    const ongoing = blocks.filter((b) => getBlockStatus(b) === "ongoing").length;
    const upcoming = blocks.filter((b) => getBlockStatus(b) === "upcoming").length;
    const totalDays = blocks.reduce((acc, b) => acc + getDurationDays(b.startDate, b.endDate), 0);
    return { total: blocks.length, entireHotel, roomSpecific, ongoing, upcoming, totalDays };
  }, [blocks, todayStr]);

  // Scope counts for filter chips
  const scopeCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL_SCOPES: blocks.length,
      All: 0,
      Standard: 0,
      Deluxe: 0,
      "Super Deluxe": 0,
      Suite: 0,
    };
    blocks.forEach((b) => {
      if (counts[b.roomType] !== undefined) counts[b.roomType] += 1;
    });
    return counts;
  }, [blocks]);

  // Filtered blocks
  const filteredBlocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return blocks.filter((b) => {
      if (scopeFilter !== "ALL_SCOPES" && b.roomType !== scopeFilter) return false;
      if (!q) return true;
      const startLabel = formatDateUTC(b.startDate, { month: "short", day: "numeric", year: "numeric" }).toLowerCase();
      const endLabel = formatDateUTC(b.endDate, { month: "short", day: "numeric", year: "numeric" }).toLowerCase();
      const scopeLabel = b.roomType === "All" ? "entire hotel all rooms" : `${b.roomType} rooms`.toLowerCase();
      const noteLabel = (b.reason || "").toLowerCase();
      return (
        startLabel.includes(q) ||
        endLabel.includes(q) ||
        scopeLabel.includes(q) ||
        noteLabel.includes(q)
      );
    });
  }, [blocks, scopeFilter, searchQuery]);

  // Group filtered blocks chronologically by Month Year
  const groupedByMonth = useMemo(() => {
    const groups: { key: string; label: string; items: any[] }[] = [];
    const map = new Map<string, { key: string; label: string; items: any[] }>();
    filteredBlocks.forEach((b) => {
      const s = getDatePart(b.startDate);
      const key = s.slice(0, 7); // YYYY-MM
      if (!map.has(key)) {
        const label = formatDateUTC(b.startDate, { month: "long", year: "numeric" });
        const group = { key, label, items: [] };
        map.set(key, group);
        groups.push(group);
      }
      map.get(key)!.items.push(b);
    });
    return groups;
  }, [filteredBlocks]);

  // Calendar grid data
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: ({ dateStr: string; day: number; blocks: any[] } | null)[] = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const dayBlocks = filteredBlocks.filter((b) => {
        const s = getDatePart(b.startDate);
        const e = getDatePart(b.endDate);
        return dateStr >= s && dateStr <= e;
      });
      cells.push({ dateStr, day, blocks: dayBlocks });
    }
    return cells;
  }, [calendarMonth, filteredBlocks]);

  const isAtMinCalendarMonth = useMemo(() => {
    const now = new Date();
    return (
      calendarMonth.getFullYear() === now.getFullYear() &&
      calendarMonth.getMonth() === now.getMonth()
    );
  }, [calendarMonth]);

  const selectedDayBlocks = useMemo(() => {
    if (!selectedCalendarDay) return [];
    return filteredBlocks.filter((b) => {
      const s = getDatePart(b.startDate);
      const e = getDatePart(b.endDate);
      return selectedCalendarDay >= s && selectedCalendarDay <= e;
    });
  }, [selectedCalendarDay, filteredBlocks]);

  const drawerDuration = useMemo(() => {
    if (!startDate || !endDate || startDate > endDate) return null;
    return getDurationDays(startDate, endDate);
  }, [startDate, endDate]);

  return (
    <div className="space-y-6 animate-fadeIn text-slate-700">
      {/* ── Top Command Header ── */}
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
            <CalendarOff className="h-6 w-6 shrink-0" style={{ color: "#DC2626" }} />
            <span>Date & Room Blocker</span>
          </h1>
          <p className="text-xs md:text-sm" style={{ color: "#64748B" }}>
            Disable check-ins for specific dates when rooms are fully booked or undergoing maintenance.
          </p>
        </div>

        <button
          onClick={() => openCreateDrawer()}
          className="inline-flex items-center justify-center gap-2 rounded-xl font-semibold px-5 py-3 text-xs tracking-wider uppercase transition cursor-pointer text-white shrink-0 active:scale-95"
          style={{
            background: "linear-gradient(135deg, #1E3A8A 0%, #DC2626 100%)",
            boxShadow: "0 4px 14px rgba(30,58,138,0.22)",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.filter = "brightness(1.08)";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.filter = "none";
          }}
        >
          <Plus className="h-4 w-4" />
          <span>New Date Block</span>
        </button>
      </div>

      {/* Auto-Cleanup Notice (shown only when expired past blocks were just purged) */}
      {autoCleanedCount > 0 && (
        <div
          className="rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs animate-fadeIn"
          style={{
            borderColor: "rgba(29,78,216,0.16)",
            background: "rgba(29,78,216,0.04)",
            color: "#1E3A8A",
          }}
        >
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0" style={{ color: "#1D4ED8" }} />
            <span>
              Auto-cleaned <strong>{autoCleanedCount}</strong> expired past{" "}
              {autoCleanedCount === 1 ? "block" : "blocks"} from the database and this list.
            </span>
          </div>
          <button
            onClick={() => setAutoCleanedCount(0)}
            className="text-blue-700/70 hover:text-blue-800 cursor-pointer"
            aria-label="Dismiss cleanup notice"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* ── KPI Summary Strip ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div
          className="rounded-2xl p-4 flex items-center justify-between"
          style={{
            background: "white",
            border: "1px solid rgba(29,78,216,0.1)",
            boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
          }}
        >
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Active Blocks</p>
            <p className="text-2xl font-bold mt-1" style={{ color: "#0F172A", fontFamily: "Georgia, serif" }}>
              {stats.total}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {stats.ongoing > 0 ? `${stats.ongoing} ongoing · ` : ""}
              {stats.upcoming} upcoming
            </p>
          </div>
          <div
            className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: "rgba(29,78,216,0.08)", color: "#1D4ED8" }}
          >
            <CalendarOff className="h-5 w-5" />
          </div>
        </div>

        <div
          className="rounded-2xl p-4 flex items-center justify-between"
          style={{
            background: "white",
            border: "1px solid rgba(220,38,38,0.14)",
            boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
          }}
        >
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Entire Hotel</p>
            <p className="text-2xl font-bold mt-1" style={{ color: "#DC2626", fontFamily: "Georgia, serif" }}>
              {stats.entireHotel}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">Full property locks</p>
          </div>
          <div
            className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: "rgba(220,38,38,0.08)", color: "#DC2626" }}
          >
            <Building2 className="h-5 w-5" />
          </div>
        </div>

        <div
          className="rounded-2xl p-4 flex items-center justify-between"
          style={{
            background: "white",
            border: "1px solid rgba(29,78,216,0.1)",
            boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
          }}
        >
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Room-Specific</p>
            <p className="text-2xl font-bold mt-1" style={{ color: "#1E3A8A", fontFamily: "Georgia, serif" }}>
              {stats.roomSpecific}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">Partial inventory blocks</p>
          </div>
          <div
            className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: "rgba(30,58,138,0.08)", color: "#1E3A8A" }}
          >
            <BedDouble className="h-5 w-5" />
          </div>
        </div>

        <div
          className="rounded-2xl p-4 flex items-center justify-between"
          style={{
            background: "white",
            border: "1px solid rgba(29,78,216,0.1)",
            boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
          }}
        >
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Days Covered</p>
            <p className="text-2xl font-bold mt-1" style={{ color: "#0D1B4A", fontFamily: "Georgia, serif" }}>
              {stats.totalDays}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">Total blocked room-days</p>
          </div>
          <div
            className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: "rgba(13,27,74,0.06)", color: "#0D1B4A" }}
          >
            <CalendarDays className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* ── Control Toolbar (Scope Filter Pills + Search + View Switcher) ── */}
      <div
        className="rounded-2xl p-4 space-y-3"
        style={{
          background: "white",
          border: "1px solid rgba(29,78,216,0.1)",
          boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Scope Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: "ALL_SCOPES" as ScopeFilter, label: "All Scopes" },
              { key: "All" as ScopeFilter, label: "Entire Hotel" },
              { key: "Standard" as ScopeFilter, label: "Standard" },
              { key: "Deluxe" as ScopeFilter, label: "Deluxe" },
              { key: "Super Deluxe" as ScopeFilter, label: "Super Deluxe" },
              { key: "Suite" as ScopeFilter, label: "Suite" },
            ].map((pill) => {
              const active = scopeFilter === pill.key;
              const isHotel = pill.key === "All";
              const count = scopeCounts[pill.key] || 0;
              return (
                <button
                  key={pill.key}
                  onClick={() => setScopeFilter(pill.key)}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer border"
                  style={
                    active
                      ? {
                          background: isHotel ? "#DC2626" : "#1E3A8A",
                          borderColor: isHotel ? "#DC2626" : "#1E3A8A",
                          color: "white",
                          boxShadow: isHotel
                            ? "0 2px 8px rgba(220,38,38,0.22)"
                            : "0 2px 8px rgba(30,58,138,0.22)",
                        }
                      : {
                          background: "#F8FAFC",
                          borderColor: "#E2E8F0",
                          color: "#475569",
                        }
                  }
                >
                  <span>{pill.label}</span>
                  <span
                    className="rounded-full px-1.5 py-0.2 text-[9px] font-bold"
                    style={
                      active
                        ? { background: "rgba(255,255,255,0.22)", color: "white" }
                        : { background: "#E2E8F0", color: "#475569" }
                    }
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Controls: Search + View Switcher */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 sm:w-56">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search date, scope, note..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 py-2 text-xs text-slate-700 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100 transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 shrink-0">
              <button
                onClick={() => setViewMode("timeline")}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer"
                style={
                  viewMode === "timeline"
                    ? { background: "white", color: "#1E3A8A", boxShadow: "0 1px 4px rgba(13,27,74,0.08)" }
                    : { color: "#64748B" }
                }
              >
                <LayoutList className="h-3.5 w-3.5" />
                <span>Timeline</span>
              </button>
              <button
                onClick={() => setViewMode("calendar")}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition cursor-pointer"
                style={
                  viewMode === "calendar"
                    ? { background: "white", color: "#1E3A8A", boxShadow: "0 1px 4px rgba(13,27,74,0.08)" }
                    : { color: "#64748B" }
                }
              >
                <CalendarDays className="h-3.5 w-3.5" />
                <span>Calendar</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Main Content Stage ── */}
      {loading ? (
        <div
          className="rounded-2xl p-20 text-center"
          style={{
            background: "white",
            border: "1px solid rgba(29,78,216,0.1)",
            boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
          }}
        >
          <div
            className="relative mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-transparent"
            style={{ borderTopColor: "#DC2626", borderRightColor: "#1D4ED8" }}
          />
          <p className="text-slate-400 text-xs">Loading block schedule...</p>
        </div>
      ) : viewMode === "timeline" ? (
        /* ── TIMELINE CARDS VIEW (Grouped by Month) ── */
        filteredBlocks.length === 0 ? (
          <div
            className="rounded-2xl p-16 text-center space-y-3"
            style={{
              background: "white",
              border: "1px dashed #CBD5E1",
            }}
          >
            <div
              className="mx-auto h-12 w-12 rounded-2xl flex items-center justify-center"
              style={{ background: "rgba(29,78,216,0.06)", color: "#1D4ED8" }}
            >
              <CalendarOff className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-700" style={{ fontFamily: "Georgia, serif" }}>
              {blocks.length === 0 ? "No active date blocks" : "No blocks match your filters"}
            </p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {blocks.length === 0
                ? "All room categories are currently open for public booking. Create a date block whenever you need to lock inventory."
                : "Try clearing your search term or switching back to All Scopes."}
            </p>
            <div className="pt-2">
              {blocks.length === 0 ? (
                <button
                  onClick={() => openCreateDrawer()}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  style={{ background: "linear-gradient(135deg, #1E3A8A 0%, #DC2626 100%)" }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create First Block</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    setScopeFilter("ALL_SCOPES");
                    setSearchQuery("");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Filters</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-7">
            {groupedByMonth.map((group) => (
              <section key={group.key} className="space-y-3">
                {/* Month Divider Header */}
                <div className="flex items-center gap-3">
                  <span
                    className="inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-bold border"
                    style={{
                      fontFamily: "Georgia, serif",
                      background: "white",
                      color: "#0D1B4A",
                      borderColor: "rgba(29,78,216,0.14)",
                      boxShadow: "0 2px 8px rgba(13,27,74,0.04)",
                    }}
                  >
                    <Calendar className="h-3.5 w-3.5" style={{ color: "#1D4ED8" }} />
                    {group.label}
                  </span>
                  <div className="h-px flex-1" style={{ background: "rgba(29,78,216,0.12)" }} />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {group.items.length} {group.items.length === 1 ? "Block" : "Blocks"}
                  </span>
                </div>

                {/* Month Block Cards */}
                <div className="relative pl-4 sm:pl-6 space-y-3">
                  {/* Vertical Timeline Spine */}
                  <div
                    className="absolute left-[7px] sm:left-[11px] top-3 bottom-3 w-[2px] rounded-full"
                    style={{ background: "linear-gradient(to bottom, rgba(29,78,216,0.25), rgba(220,38,38,0.18))" }}
                  />

                  {group.items.map((b) => {
                    const isAll = b.roomType === "All";
                    const duration = getDurationDays(b.startDate, b.endDate);
                    const status = getBlockStatus(b);
                    const startDayNum = formatDateUTC(b.startDate, { day: "2-digit" });
                    const startMon = formatDateUTC(b.startDate, { month: "short" });
                    const endFull = formatDateUTC(b.endDate, { month: "short", day: "numeric", year: "numeric" });
                    const startFull = formatDateUTC(b.startDate, { month: "short", day: "numeric", year: "numeric" });

                    return (
                      <div key={b.id || b._id} className="relative group">
                        {/* Timeline Dot */}
                        <span
                          className="absolute -left-[15px] sm:-left-[19px] top-1/2 -translate-y-1/2 h-3 w-3 rounded-full border-2 border-white shadow-sm transition-transform group-hover:scale-125"
                          style={{ background: isAll ? "#DC2626" : "#1D4ED8" }}
                        />

                        {/* Schedule Ticket Card */}
                        <div
                          onClick={() => setSelectedPreviewBlock(b)}
                          className="relative overflow-hidden rounded-2xl bg-white border transition-all duration-200 cursor-pointer hover:translate-x-0.5 flex flex-col md:flex-row md:items-center gap-4 p-4 sm:p-5"
                          style={{
                            borderColor: "rgba(29,78,216,0.1)",
                            boxShadow: "0 4px 18px rgba(13,27,74,0.05)",
                          }}
                        >
                          {/* Left Color Accent Strip */}
                          <div
                            className="absolute left-0 top-0 bottom-0 w-1.5"
                            style={{ background: isAll ? "#DC2626" : "#1D4ED8" }}
                          />

                          {/* Date Tile */}
                          <div className="flex items-center gap-3.5 pl-2 md:w-64 shrink-0">
                            <div
                              className="h-14 w-14 rounded-xl flex flex-col items-center justify-center shrink-0 border"
                              style={{
                                background: isAll ? "rgba(220,38,38,0.05)" : "rgba(29,78,216,0.05)",
                                borderColor: isAll ? "rgba(220,38,38,0.18)" : "rgba(29,78,216,0.18)",
                              }}
                            >
                              <span
                                className="text-[9px] font-bold uppercase tracking-wider leading-none"
                                style={{ color: isAll ? "#DC2626" : "#1D4ED8" }}
                              >
                                {startMon}
                              </span>
                              <span
                                className="text-xl font-bold leading-tight mt-0.5"
                                style={{ color: "#0F172A", fontFamily: "Georgia, serif" }}
                              >
                                {startDayNum}
                              </span>
                            </div>

                            <div className="min-w-0">
                              <div className="text-sm font-bold text-slate-800 truncate">{startFull}</div>
                              <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                                {duration === 1 ? "Single-day block" : `to ${endFull}`}
                              </div>
                              <span
                                className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold mt-1.5"
                                style={{ background: "#F1F5F9", color: "#334155" }}
                              >
                                {duration} {duration === 1 ? "Day" : "Days"}
                              </span>
                            </div>
                          </div>

                          {/* Middle Info: Scope, Status & Reason */}
                          <div className="flex-1 min-w-0 pl-2 md:pl-0 md:border-l md:border-slate-100 md:pl-5 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                                style={{
                                  background: isAll ? "rgba(220,38,38,0.06)" : "rgba(29,78,216,0.06)",
                                  color: isAll ? "#DC2626" : "#1D4ED8",
                                  borderColor: isAll ? "rgba(220,38,38,0.18)" : "rgba(29,78,216,0.18)",
                                }}
                              >
                                {isAll ? <Building2 className="h-3 w-3" /> : <BedDouble className="h-3 w-3" />}
                                {isAll ? "Entire Hotel" : `${b.roomType} Rooms`}
                              </span>

                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                                style={
                                  status === "ongoing"
                                    ? { background: "rgba(220,38,38,0.1)", color: "#B91C1C" }
                                    : status === "upcoming"
                                    ? { background: "rgba(5,150,105,0.08)", color: "#059669" }
                                    : { background: "#F1F5F9", color: "#64748B" }
                                }
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{
                                    background:
                                      status === "ongoing" ? "#DC2626" : status === "upcoming" ? "#059669" : "#94A3B8",
                                  }}
                                />
                                {status === "ongoing" ? "Active Now" : status === "upcoming" ? "Upcoming" : "Past"}
                              </span>
                            </div>

                            <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                              {b.reason ? (
                                b.reason
                              ) : (
                                <span className="text-slate-400">No administrative notes added</span>
                              )}
                            </p>
                          </div>

                          {/* Right Actions */}
                          <div
                            className="flex items-center gap-1.5 pl-2 md:pl-0 shrink-0 self-end md:self-center"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={() => setSelectedPreviewBlock(b)}
                              className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 p-2 transition cursor-pointer"
                              title="View block details"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => openEditDrawer(b)}
                              className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700 text-slate-600 p-2 transition cursor-pointer"
                              title="Edit date block"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleRemoveBlock(b.id || b._id)}
                              className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-600 p-2 transition cursor-pointer"
                              title="Lift date block"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )
      ) : (
        /* ── MONTHLY CALENDAR MATRIX VIEW ── */
        <div className="grid gap-5 lg:grid-cols-3">
          <div
            className="rounded-2xl p-5 lg:col-span-2 space-y-4"
            style={{
              background: "white",
              border: "1px solid rgba(29,78,216,0.1)",
              boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
            }}
          >
            {/* Calendar Header */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold" style={{ fontFamily: "Georgia, serif", color: "#0D1B4A" }}>
                {calendarMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    const now = new Date();
                    setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                    setSelectedCalendarDay(todayStr);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer"
                >
                  Today
                </button>
                <button
                  onClick={() => {
                    if (isAtMinCalendarMonth) return;
                    setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1));
                  }}
                  disabled={isAtMinCalendarMonth}
                  title={isAtMinCalendarMonth ? "Past months cannot be viewed" : "Previous month"}
                  className={`rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 transition ${
                    isAtMinCalendarMonth ? "opacity-35 cursor-not-allowed" : "hover:bg-slate-100 cursor-pointer"
                  }`}
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() =>
                    setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))
                  }
                  className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 p-1.5 text-slate-600 cursor-pointer"
                  aria-label="Next month"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            {/* Day Grid */}
            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} className="h-16 sm:h-20 rounded-xl bg-slate-50/40" />;
                }
                const isPast = cell.dateStr < todayStr;
                const hasAllBlock = !isPast && cell.blocks.some((b) => b.roomType === "All");
                const hasRoomBlock = !isPast && cell.blocks.some((b) => b.roomType !== "All");
                const isSelected = !isPast && selectedCalendarDay === cell.dateStr;
                const isToday = cell.dateStr === todayStr;

                return (
                  <button
                    key={cell.dateStr}
                    onClick={() => !isPast && setSelectedCalendarDay(cell.dateStr)}
                    disabled={isPast}
                    title={isPast ? "Past date (unavailable)" : undefined}
                    className={`h-16 sm:h-20 rounded-xl border p-1.5 sm:p-2 text-left flex flex-col justify-between transition relative ${
                      isPast ? "cursor-not-allowed" : "cursor-pointer"
                    }`}
                    style={{
                      background: isPast
                        ? "#F8FAFC"
                        : hasAllBlock
                        ? "rgba(220,38,38,0.06)"
                        : hasRoomBlock
                        ? "rgba(29,78,216,0.06)"
                        : "#FFFFFF",
                      borderColor: isPast
                        ? "#E2E8F0"
                        : isSelected
                        ? "#1E3A8A"
                        : hasAllBlock
                        ? "rgba(220,38,38,0.28)"
                        : hasRoomBlock
                        ? "rgba(29,78,216,0.25)"
                        : "#E2E8F0",
                      boxShadow: isSelected ? "0 0 0 2px rgba(30,58,138,0.18)" : "none",
                    }}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`text-xs font-bold ${
                          isToday
                            ? "rounded-full px-1.5 py-0.5 text-white text-[10px]"
                            : isPast
                            ? "text-slate-400 line-through"
                            : "text-slate-700"
                        }`}
                        style={isToday ? { background: "#1E3A8A" } : undefined}
                      >
                        {cell.day}
                      </span>
                      {!isPast && cell.blocks.length > 0 && (
                        <span
                          className="text-[9px] font-bold rounded-full px-1.5 py-0.2"
                          style={{
                            background: hasAllBlock ? "#DC2626" : "#1D4ED8",
                            color: "white",
                          }}
                        >
                          {cell.blocks.length}
                        </span>
                      )}
                    </div>

                    {isPast ? (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <X className="h-6 w-6 text-slate-300/90" strokeWidth={2.2} />
                      </div>
                    ) : cell.blocks.length > 0 ? (
                      <div className="flex items-center gap-1 flex-wrap">
                        {hasAllBlock && (
                          <span className="h-1.5 w-full rounded-full" style={{ background: "#DC2626" }} />
                        )}
                        {!hasAllBlock && hasRoomBlock && (
                          <span className="h-1.5 w-full rounded-full" style={{ background: "#1D4ED8" }} />
                        )}
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: "#DC2626" }} />
                Entire Hotel Blocked
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: "#1D4ED8" }} />
                Room-Specific Block
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border border-slate-300 bg-white" />
                Open for Booking
              </span>
              <span className="inline-flex items-center gap-1">
                <X className="h-3.5 w-3.5 text-slate-400" strokeWidth={2.5} />
                Past Date
              </span>
            </div>
          </div>

          {/* Right Side Day Inspector */}
          <div
            className="rounded-2xl p-5 space-y-4 self-start"
            style={{
              background: "white",
              border: "1px solid rgba(29,78,216,0.1)",
              boxShadow: "0 4px 20px rgba(13,27,74,0.05)",
            }}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Day Inspector</p>
                <h3 className="text-sm font-bold text-slate-800 mt-0.5" style={{ fontFamily: "Georgia, serif" }}>
                  {selectedCalendarDay
                    ? formatDateUTC(selectedCalendarDay + "T00:00:00.000Z", {
                        weekday: "short",
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "Select a date"}
                </h3>
              </div>
              {selectedCalendarDay && (
                <button
                  onClick={() => openCreateDrawer(selectedCalendarDay >= todayStr ? selectedCalendarDay : undefined)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white cursor-pointer"
                  style={{ background: "linear-gradient(135deg, #1E3A8A 0%, #DC2626 100%)" }}
                >
                  <Plus className="h-3 w-3" />
                  Block
                </button>
              )}
            </div>

            {!selectedCalendarDay ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                Click any date on the calendar to view active restrictions or quickly add a new block.
              </p>
            ) : selectedDayBlocks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center space-y-2">
                <p className="text-xs font-semibold text-slate-600">Open for Booking</p>
                <p className="text-[11px] text-slate-400">No date blocks overlap this day.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {selectedDayBlocks.map((b) => {
                  const isAll = b.roomType === "All";
                  return (
                    <div
                      key={b.id || b._id}
                      onClick={() => setSelectedPreviewBlock(b)}
                      className="rounded-xl border p-3.5 space-y-2 cursor-pointer transition hover:bg-slate-50"
                      style={{
                        borderColor: isAll ? "rgba(220,38,38,0.2)" : "rgba(29,78,216,0.2)",
                        borderLeftWidth: "3px",
                        borderLeftColor: isAll ? "#DC2626" : "#1D4ED8",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="inline-flex rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                          style={{
                            background: isAll ? "rgba(220,38,38,0.08)" : "rgba(29,78,216,0.08)",
                            color: isAll ? "#DC2626" : "#1D4ED8",
                          }}
                        >
                          {isAll ? "Entire Hotel" : `${b.roomType} Rooms`}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-400">
                          {getDurationDays(b.startDate, b.endDate)}d
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-700 font-medium">
                        {formatDateUTC(b.startDate, { month: "short", day: "numeric" })} —{" "}
                        {formatDateUTC(b.endDate, { month: "short", day: "numeric", year: "numeric" })}
                      </p>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        {b.reason || "No notes provided"}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Centered Pop-Up Modal (Create / Edit Date Block + Success State) ── */}
      {isDrawerOpen && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:pb-12 overflow-y-auto backdrop-blur-sm transition-opacity"
          style={{ background: "rgba(13, 27, 74, 0.42)" }}
          onClick={closeDrawer}
        >
          {successPopup ? (
            /* ── Smooth Animated Success Card ── */
            <div
              className="relative w-full max-w-sm overflow-hidden rounded-2xl border bg-white shadow-[0_24px_60px_rgba(13,27,74,0.24)] animate-scaleUp text-center"
              style={{ borderColor: "rgba(5,150,105,0.18)" }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Decorative soft emerald glow */}
              <div
                className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 h-40 w-40 rounded-full blur-2xl opacity-35"
                style={{ background: "#10B981" }}
              />

              <div className="relative px-7 pt-8 pb-6 space-y-4">
                {/* Animated SVG Checkmark */}
                <div className="mx-auto h-20 w-20 flex items-center justify-center animate-success-pop">
                  <svg className="h-20 w-20" viewBox="0 0 56 56" fill="none">
                    <circle
                      cx="28"
                      cy="28"
                      r="25"
                      fill="rgba(16,185,129,0.08)"
                      stroke="#10B981"
                      strokeWidth="3"
                      strokeLinecap="round"
                      className="animate-success-circle"
                    />
                    <path
                      d="M17 29.5L24.5 36.5L39.5 21"
                      stroke="#059669"
                      strokeWidth="3.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="animate-success-check"
                    />
                  </svg>
                </div>

                <div className="space-y-1">
                  <h3
                    className="text-xl font-bold"
                    style={{ fontFamily: "Georgia, serif", color: "#0F172A" }}
                  >
                    {successPopup.mode === "edit" ? "Date Block Updated!" : "Dates Blocked!"}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {successPopup.mode === "edit"
                      ? "Your changes have been saved and applied immediately."
                      : "Check-ins are now disabled for the selected window."}
                  </p>
                </div>

                {/* Compact Summary Pill */}
                <div
                  className="rounded-xl border p-3.5 text-xs space-y-1.5"
                  style={{
                    background: "#F8FAFC",
                    borderColor: "rgba(29,78,216,0.12)",
                  }}
                >
                  <div className="font-bold text-slate-800">
                    {formatDateUTC(successPopup.startDate + "T00:00:00.000Z", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                    {successPopup.duration > 1 && (
                      <>
                        {" "}
                        <span className="text-slate-400 font-normal">→</span>{" "}
                        {formatDateUTC(successPopup.endDate + "T00:00:00.000Z", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </>
                    )}
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <span
                      className="inline-flex rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                      style={{
                        background:
                          successPopup.roomType === "All"
                            ? "rgba(220,38,38,0.08)"
                            : "rgba(29,78,216,0.08)",
                        color: successPopup.roomType === "All" ? "#DC2626" : "#1D4ED8",
                      }}
                    >
                      {successPopup.roomType === "All"
                        ? "Entire Hotel"
                        : `${successPopup.roomType} Rooms`}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      {successPopup.duration} {successPopup.duration === 1 ? "Day" : "Days"}
                    </span>
                  </div>
                </div>

                <button
                  onClick={closeDrawer}
                  className="w-full rounded-xl py-2.5 text-xs font-bold uppercase tracking-wider text-white transition cursor-pointer active:scale-95"
                  style={{
                    background: "linear-gradient(135deg, #059669 0%, #10B981 100%)",
                    boxShadow: "0 4px 14px rgba(16,185,129,0.28)",
                  }}
                >
                  Done
                </button>
              </div>

              {/* Subtle Auto-Close Progress Bar */}
              <div className="h-1 w-full bg-slate-100">
                <div
                  className="h-full animate-success-progress"
                  style={{ background: "linear-gradient(90deg, #059669, #10B981)" }}
                />
              </div>
            </div>
          ) : (
            /* ── Create / Edit Pop-Up Form Modal ── */
            <div
              className="relative w-full max-w-lg max-h-[92vh] overflow-hidden rounded-2xl border bg-white shadow-[0_24px_60px_rgba(13,27,74,0.24)] flex flex-col animate-scaleUp"
              style={{ borderColor: "rgba(29, 78, 216, 0.14)" }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
                <div>
                  <h2
                    className="text-lg font-bold flex items-center gap-2"
                    style={{ color: "#0F172A", fontFamily: "Georgia, serif" }}
                  >
                    {editingBlockId ? (
                      <Pencil className="h-4.5 w-4.5" style={{ color: "#DC2626" }} />
                    ) : (
                      <Plus className="h-4.5 w-4.5" style={{ color: "#1D4ED8" }} />
                    )}
                    <span>{editingBlockId ? "Edit Date Block" : "Create Date Block"}</span>
                  </h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Configure check-in restrictions and inventory scope.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Modal Body */}
              <form onSubmit={handleFormSubmit} className="flex flex-col flex-1 overflow-hidden text-xs">
                <div className="overflow-y-auto px-6 py-4 space-y-4 flex-1">
                  {error && (
                    <div
                      className="rounded-xl border p-3 flex items-center gap-2"
                      style={{
                        borderColor: "rgba(220,38,38,0.2)",
                        background: "rgba(220,38,38,0.05)",
                        color: "#DC2626",
                      }}
                    >
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  {/* Date Range Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        className="block text-[10px] uppercase tracking-wider mb-1.5 font-bold"
                        style={{ color: "#1E3A8A" }}
                      >
                        Start Date (Check-In)
                      </label>
                      <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none z-10" />
                        <input
                          ref={startInputRef}
                          type="text"
                          id="startDate"
                          required
                          placeholder="dd/mm/yyyy"
                          style={{ display: "none" }}
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        className="block text-[10px] uppercase tracking-wider mb-1.5 font-bold"
                        style={{ color: "#1E3A8A" }}
                      >
                        End Date (Check-Out)
                      </label>
                      <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none z-10" />
                        <input
                          ref={endInputRef}
                          type="text"
                          id="endDate"
                          required
                          placeholder="dd/mm/yyyy"
                          style={{ display: "none" }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Duration Preview Pill */}
                  {drawerDuration !== null && (
                    <div
                      className="rounded-xl border px-3.5 py-2 flex items-center justify-between text-[11px]"
                      style={{
                        borderColor: "rgba(29,78,216,0.12)",
                        background: "rgba(29,78,216,0.03)",
                      }}
                    >
                      <span className="text-slate-500 font-medium">Selected window duration</span>
                      <span className="font-bold" style={{ color: "#1E3A8A" }}>
                        {drawerDuration} {drawerDuration === 1 ? "Day" : "Days"}
                      </span>
                    </div>
                  )}

                  {/* Compact Scope Selector Grid */}
                  <div>
                    <label
                      className="block text-[10px] uppercase tracking-wider mb-1.5 font-bold"
                      style={{ color: "#1E3A8A" }}
                    >
                      Scope / Room Type
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {ROOM_SCOPE_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = roomType === opt.value;
                        const isAll = opt.value === "All";
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setRoomType(opt.value)}
                            className={`rounded-xl border px-3 py-2 flex items-center justify-between text-left transition cursor-pointer ${
                              isAll ? "sm:col-span-2" : ""
                            }`}
                            style={
                              active
                                ? {
                                    background: isAll ? "rgba(220,38,38,0.05)" : "rgba(29,78,216,0.05)",
                                    borderColor: isAll ? "#DC2626" : "#1D4ED8",
                                  }
                                : {
                                    background: "#F8FAFC",
                                    borderColor: "#E2E8F0",
                                  }
                            }
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
                                style={{
                                  background: active
                                    ? isAll
                                      ? "rgba(220,38,38,0.12)"
                                      : "rgba(29,78,216,0.12)"
                                    : "white",
                                  color: active ? (isAll ? "#DC2626" : "#1D4ED8") : "#64748B",
                                }}
                              >
                                <Icon className="h-3.5 w-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-slate-800 text-xs truncate">{opt.label}</div>
                                <div className="text-[10px] text-slate-400 truncate">{opt.sub}</div>
                              </div>
                            </div>
                            <span
                              className="h-4 w-4 rounded-full border-2 flex items-center justify-center shrink-0 ml-2"
                              style={{
                                borderColor: active ? (isAll ? "#DC2626" : "#1D4ED8") : "#CBD5E1",
                              }}
                            >
                              {active && (
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ background: isAll ? "#DC2626" : "#1D4ED8" }}
                                />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Reason / Notes */}
                  <div>
                    <label
                      className="block text-[10px] uppercase tracking-wider mb-1.5 font-bold"
                      style={{ color: "#1E3A8A" }}
                    >
                      Reason / Note
                    </label>
                    <textarea
                      placeholder="e.g. Peak Season block, maintenance, group booking..."
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      rows={2}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-800 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100 transition-all duration-200 resize-none"
                    />
                  </div>
                </div>

                {/* Sticky Modal Footer */}
                <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={closeDrawer}
                    className="rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold px-4 py-2.5 text-xs tracking-wider uppercase transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 rounded-xl font-semibold py-2.5 text-xs tracking-wider uppercase transition cursor-pointer text-white disabled:opacity-50 active:scale-[0.99]"
                    style={{
                      background: "linear-gradient(135deg, #1E3A8A 0%, #DC2626 100%)",
                      boxShadow: "0 2px 10px rgba(30,58,138,0.22)",
                    }}
                  >
                    {submitting ? "Processing..." : editingBlockId ? "Update Block" : "Block Dates"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>,
        document.body
      )}

      {/* ── Block Preview Modal ── */}
      {selectedPreviewBlock && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:pb-12 overflow-y-auto backdrop-blur-sm transition-opacity duration-300"
          style={{ background: "rgba(13, 27, 74, 0.4)" }}
          onClick={() => setSelectedPreviewBlock(null)}
        >
          <div
            className="relative w-full max-w-lg overflow-hidden rounded-2xl border bg-white shadow-[0_20px_50px_rgba(13,27,74,0.15)] animate-scaleUp text-sm"
            style={{ borderColor: "rgba(29, 78, 216, 0.12)", color: "var(--hd-gray-700)" }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Decorative background glow */}
            <div
              className="absolute -right-16 -top-16 h-36 w-36 rounded-full blur-xl pointer-events-none opacity-40"
              style={{ background: "linear-gradient(to bottom right, var(--hd-blue-400), var(--hd-blue-100))" }}
            />

            {/* Header */}
            <div className="border-b px-6 py-4 flex items-center justify-between" style={{ borderColor: "#F1F5F9" }}>
              <h3
                className="text-lg font-bold flex items-center gap-2"
                style={{ fontFamily: "Georgia, serif", color: "#0F172A" }}
              >
                <CalendarOff className="h-5 w-5" style={{ color: "#DC2626" }} />
                <span>Date Block Specifications</span>
              </h3>
              <button
                onClick={() => setSelectedPreviewBlock(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-6">
              {/* Date Highlight Box */}
              <div
                className="rounded-xl border p-5 space-y-3 relative overflow-hidden"
                style={{ borderColor: "rgba(29, 78, 216, 0.1)", background: "rgba(29, 78, 216, 0.02)" }}
              >
                <div className="absolute right-4 top-4 text-slate-200/50 font-mono font-bold text-5xl select-none pointer-events-none">
                  {getDurationDays(selectedPreviewBlock.startDate, selectedPreviewBlock.endDate)}d
                </div>

                <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: "#1D4ED8" }}>
                  Blocked Duration
                </span>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase font-bold">Check-In</span>
                    <span className="font-semibold text-slate-800 text-base">
                      {formatDateUTC(selectedPreviewBlock.startDate, {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  <div className="hidden sm:block text-slate-300 font-serif text-xl select-none">➔</div>
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase font-bold">Check-Out</span>
                    <span className="font-semibold text-slate-800 text-base">
                      {formatDateUTC(selectedPreviewBlock.endDate, {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Scope Card */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: "#1D4ED8" }}>
                  Scope of Restriction
                </span>
                <div className="flex items-center gap-3">
                  <span
                    className="inline-flex rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider"
                    style={{
                      background:
                        selectedPreviewBlock.roomType === "All" ? "rgba(220,38,38,0.06)" : "rgba(29,78,216,0.06)",
                      color: selectedPreviewBlock.roomType === "All" ? "#DC2626" : "#1D4ED8",
                      borderColor:
                        selectedPreviewBlock.roomType === "All" ? "rgba(220,38,38,0.15)" : "rgba(29,78,216,0.15)",
                    }}
                  >
                    {selectedPreviewBlock.roomType === "All"
                      ? "Entire Hotel Blocked"
                      : `${selectedPreviewBlock.roomType} Rooms Blocked`}
                  </span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {selectedPreviewBlock.roomType === "All"
                    ? "All rooms and classifications (Standard, Deluxe, Super Deluxe, Suite) are completely locked. Guests cannot select check-in dates matching this window."
                    : `Only the ${selectedPreviewBlock.roomType} room category is restricted. Other room categories remain open and searchable on public booking wizards.`}
                </p>
              </div>

              {/* Reason card */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: "#1D4ED8" }}>
                  Reason / Administrative Notes
                </span>
                <div
                  className="rounded-xl border p-4 italic relative min-h-[60px]"
                  style={{ borderColor: "rgba(29,78,216,0.12)", background: "rgba(29,78,216,0.02)" }}
                >
                  <span
                    className="absolute left-2 top-0 text-4xl select-none font-serif leading-none"
                    style={{ color: "rgba(29,78,216,0.08)" }}
                  >
                    “
                  </span>
                  <p className="pl-4 py-1 text-slate-600 leading-relaxed font-serif text-sm">
                    {selectedPreviewBlock.reason ||
                      "No specific reason or administrative notes were registered for this block window."}
                  </p>
                </div>
              </div>

              {/* Audit info */}
              {selectedPreviewBlock.createdAt && (
                <div className="flex items-center gap-1.5 text-slate-400 text-[10px]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>
                    Registered:{" "}
                    {new Date(selectedPreviewBlock.createdAt).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                </div>
              )}
            </div>

            {/* Footer controls */}
            <div
              className="border-t px-6 py-4 bg-slate-50 flex flex-wrap gap-2 items-center justify-between"
              style={{ borderColor: "#F1F5F9" }}
            >
              <button
                onClick={() => {
                  const id = selectedPreviewBlock.id || selectedPreviewBlock._id;
                  setSelectedPreviewBlock(null);
                  handleRemoveBlock(id);
                }}
                className="rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold px-4 py-2.5 transition cursor-pointer flex items-center gap-1.5 active:scale-95"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Lift Block</span>
              </button>

              <div className="flex gap-2">
                <button
                  onClick={() => {
                    const b = selectedPreviewBlock;
                    setSelectedPreviewBlock(null);
                    openEditDrawer(b);
                  }}
                  className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold px-4 py-2.5 transition cursor-pointer flex items-center gap-1.5 active:scale-95"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit Block</span>
                </button>

                <button
                  onClick={() => setSelectedPreviewBlock(null)}
                  className="rounded-xl text-white font-bold text-xs px-5 py-2.5 transition cursor-pointer active:scale-95"
                  style={{ background: "#1D4ED8", boxShadow: "0 2px 10px rgba(29,78,216,0.2)" }}
                >
                  Close
                </button>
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
    </div>
  );
}
