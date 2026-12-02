export const CANONICAL_ROOM_TYPES = [
  "Standard",
  "Deluxe",
  "Super Deluxe",
  "Suite",
] as const;

export type CanonicalRoomType = (typeof CANONICAL_ROOM_TYPES)[number];

export const TOTAL_CAPACITIES: Record<CanonicalRoomType, number> = {
  Standard: 2,
  Deluxe: 31,
  "Super Deluxe": 8,
  Suite: 2,
};

/**
 * Normalizes any room type variant (e.g. "Standard Room", "1x Standard Room", "standard")
 * to its canonical inventory key ("Standard", "Deluxe", "Super Deluxe", "Suite").
 */
export function normalizeRoomType(roomType?: string | null): CanonicalRoomType | null {
  if (!roomType || typeof roomType !== "string") {
    return null;
  }

  const cleaned = roomType
    .trim()
    .toLowerCase()
    .replace(/^\d+\s*x\s*/i, "")
    .replace(/\s+rooms?$/i, "")
    .trim();

  if (cleaned === "standard") return "Standard";
  if (cleaned === "deluxe") return "Deluxe";
  if (cleaned === "super deluxe" || cleaned === "super-deluxe" || cleaned === "super_deluxe") {
    return "Super Deluxe";
  }
  if (cleaned === "suite") return "Suite";
  return null;
}

export function createEmptyBookedCounts(): Record<CanonicalRoomType, number> {
  return {
    Standard: 0,
    Deluxe: 0,
    "Super Deluxe": 0,
    Suite: 0,
  };
}

/**
 * Accumulates room quantities from a booking record into `bookedCounts`,
 * supporting both structured `rooms[]` and legacy comma-separated `roomType` strings.
 */
export function accumulateBookingRoomCounts(
  booking: any,
  bookedCounts: Record<string, number>
): void {
  if (Array.isArray(booking?.rooms) && booking.rooms.length > 0) {
    booking.rooms.forEach((room: any) => {
      const type = normalizeRoomType(room?.roomType);
      if (type && bookedCounts[type] !== undefined) {
        bookedCounts[type] += Number(room.quantity) || 1;
      }
    });
    return;
  }

  const rawType = booking?.roomType || booking?.room_type;
  if (typeof rawType === "string" && rawType.trim()) {
    rawType.split(",").forEach((part: string) => {
      const trimmed = part.trim();
      const qtyMatch = trimmed.match(/^(\d+)\s*x\s*(.+)$/i);
      const qty = qtyMatch ? Number(qtyMatch[1]) || 1 : 1;
      const type = normalizeRoomType(qtyMatch ? qtyMatch[2] : trimmed);
      if (type && bookedCounts[type] !== undefined) {
        bookedCounts[type] += qty;
      }
    });
  }
}

/**
 * Computes the maximum blocked room count per canonical roomType
 * across a list of overlapping RoomRestriction records.
 */
export function computeRestrictionBlockedCounts(
  restrictions: any[]
): Record<string, number> {
  const blocked: Record<string, number> = {};
  if (!Array.isArray(restrictions)) return blocked;

  restrictions.forEach((r: any) => {
    const type = normalizeRoomType(r?.roomType);
    if (!type) return;
    const count = Number(r?.blockedCount) || 0;
    if (count > (blocked[type] || 0)) {
      blocked[type] = count;
    }
  });
  return blocked;
}

/**
 * Resolves the nightly base rate for a roomType + subtype on a specific UTC night,
 * checking seasonal overrides first, then RoomPrice DB records, then defaults.
 */
export function getNightlyRoomRate(params: {
  roomType: string;
  subtype: string;
  date: Date;
  dbPrices: any[];
  seasonalPrices: any[];
}): number {
  const { roomType, subtype, date, dbPrices, seasonalPrices } = params;
  const canonicalType = normalizeRoomType(roomType) || roomType;
  const isAC = subtype.includes("AC") && !subtype.includes("Non-AC");
  const subtypeNormalized = isAC ? "AC" : "Non-AC";

  const override = seasonalPrices.find(
    (sp: any) =>
      (normalizeRoomType(sp.roomType) || sp.roomType) === canonicalType &&
      sp.subtype === subtypeNormalized &&
      new Date(sp.startDate) <= date &&
      new Date(sp.endDate) >= date
  );
  if (override) return override.price;

  const dbPriceMatch = dbPrices.find(
    (p: any) =>
      (normalizeRoomType(p.roomType) || p.roomType) === canonicalType &&
      p.subtype === subtypeNormalized
  );
  if (dbPriceMatch) return dbPriceMatch.price;

  switch (canonicalType) {
    case "Standard":
      return isAC ? 1500 : 1200;
    case "Deluxe":
      return isAC ? 1700 : 1400;
    case "Super Deluxe":
      return isAC ? 1900 : 1600;
    case "Suite":
      return 3000;
    default:
      return 1500;
  }
}
