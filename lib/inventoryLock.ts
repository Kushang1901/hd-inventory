import crypto from "crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  TOTAL_CAPACITIES,
  createEmptyBookedCounts,
  accumulateBookingRoomCounts,
  computeRestrictionBlockedCounts,
  normalizeRoomType,
} from "@/lib/roomTypes";

/** How long a room stays temporarily held while the guest completes Razorpay checkout. */
export const HOLD_DURATION_MS = 10 * 60 * 1000; // 10 minutes

export type RoomRequestInput = {
  roomType: string;
  selectedSubtype?: string;
  quantity?: number;
  guests?: number;
};

export class InventoryConflictError extends Error {
  status: number;
  constructor(message: string, status = 409) {
    super(message);
    this.name = "InventoryConflictError";
    this.status = status;
  }
}

/**
 * Returns sorted UTC YYYY-MM-DD strings for every night in [checkIn, checkOut).
 */
export function getStayDateKeys(checkIn: Date, checkOut: Date): string[] {
  const keys: string[] = [];
  const startMs = Date.UTC(
    checkIn.getUTCFullYear(),
    checkIn.getUTCMonth(),
    checkIn.getUTCDate()
  );
  const endMs = Date.UTC(
    checkOut.getUTCFullYear(),
    checkOut.getUTCMonth(),
    checkOut.getUTCDate()
  );
  const dayMs = 24 * 60 * 60 * 1000;

  for (let ms = startMs; ms < endMs; ms += dayMs) {
    keys.push(new Date(ms).toISOString().split("T")[0]);
  }

  if (keys.length === 0) {
    keys.push(new Date(startMs).toISOString().split("T")[0]);
  }

  return keys;
}

/**
 * Builds sorted, deduplicated per-(night, roomType) lock keys.
 * Sorting guarantees deadlock-free lock acquisition across concurrent transactions.
 */
export function getLockKeysForRooms(
  checkIn: Date,
  checkOut: Date,
  rooms: RoomRequestInput[]
): string[] {
  const dates = getStayDateKeys(checkIn, checkOut);
  const roomTypes = new Set<string>();

  for (const room of rooms) {
    const canonical = normalizeRoomType(room?.roomType);
    if (canonical) roomTypes.add(canonical);
  }

  const keys: string[] = [];
  for (const date of dates) {
    for (const type of roomTypes) {
      keys.push(`${date}:${type}`);
    }
  }

  return keys.sort();
}

export function isWriteConflictError(err: any): boolean {
  const code = err?.code;
  const msg = String(err?.message || "");
  return (
    code === "P2034" ||
    code === 112 ||
    msg.includes("Write conflict") ||
    msg.includes("write conflict") ||
    msg.includes("TransientTransactionError") ||
    msg.includes("Please retry your operation")
  );
}

export function isDuplicateKeyError(err: any): boolean {
  return err?.code === "P2002";
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Ensures all lock documents exist before entering a MongoDB transaction.
 * Pre-creating outside the transaction avoids upsert races inside snapshot isolation.
 */
async function ensureInventoryLocks(lockKeys: string[]): Promise<void> {
  if (lockKeys.length === 0) return;

  await Promise.all(
    lockKeys.map(async (lockKey) => {
      try {
        await prisma.inventoryLock.upsert({
          where: { lockKey },
          create: { lockKey, version: 0 },
          update: {},
        });
      } catch (err: any) {
        // Another concurrent request created the exact same lock document first — safe to ignore.
        if (!isDuplicateKeyError(err)) {
          throw err;
        }
      }
    })
  );
}

/**
 * Executes `fn` inside a MongoDB transaction serialized on all given `lockKeys`.
 * Touching the same InventoryLock document(s) inside the transaction forces MongoDB
 * to detect write skew / concurrent attempts on the same (night, roomType) and retry cleanly.
 */
export async function withInventoryLocks<T>(
  lockKeys: string[],
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  maxRetries = 5
): Promise<T> {
  const sortedKeys = [...new Set(lockKeys)].sort();
  await ensureInventoryLocks(sortedKeys);

  let lastError: any;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          for (const lockKey of sortedKeys) {
            await tx.inventoryLock.update({
              where: { lockKey },
              data: { version: { increment: 1 } },
            });
          }
          return await fn(tx);
        },
        {
          maxWait: 8000,
          timeout: 15000,
        }
      );
    } catch (err: any) {
      lastError = err;
      if (isWriteConflictError(err) && attempt < maxRetries) {
        // Jittered backoff so competing festival-traffic requests spread out smoothly.
        const delayMs = 40 * attempt + Math.floor(Math.random() * 80);
        await sleep(delayMs);
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

type DbClient = typeof prisma | Prisma.TransactionClient;

/**
 * Computes live availability for a date range, counting both confirmed active bookings
 * AND unexpired ACTIVE room holds. Pass `excludeOrderId` inside verify-payment so a
 * guest's own hold does not block their confirmation.
 */
export async function computeLiveInventory(params: {
  client?: DbClient;
  checkIn: Date;
  checkOut: Date;
  excludeOrderId?: string;
}) {
  const { client = prisma, checkIn, checkOut, excludeOrderId } = params;
  const now = new Date();

  const [overlappingBlocks, activeOverlappingBookings, activeHolds, overlappingRestrictions] =
    await Promise.all([
      client.blockedDate.findMany({
        where: {
          startDate: { lte: checkOut },
          endDate: { gte: checkIn },
        },
      }),
      client.booking.findMany({
        where: {
          bookingStatus: { not: "Cancelled" },
          checkIn: { lt: checkOut },
          checkOut: { gt: checkIn },
        },
        select: {
          rooms: true,
          roomType: true,
          room_type: true,
        },
      }),
      client.roomHold.findMany({
        where: {
          status: "ACTIVE",
          expiresAt: { gt: now },
          checkIn: { lt: checkOut },
          checkOut: { gt: checkIn },
          ...(excludeOrderId
            ? {
                OR: [
                  { razorpayOrderId: null },
                  { razorpayOrderId: { not: excludeOrderId } },
                ],
              }
            : {}),
        },
        select: {
          rooms: true,
        },
      }),
      client.roomRestriction.findMany({
        where: {
          startDate: { lte: checkOut },
          endDate: { gte: checkIn },
        },
      }),
    ]);

  const isHotelFullyBlocked = overlappingBlocks.some(
    (block: any) => block.roomType === "All"
  );
  const blockedTypes = new Set(
    overlappingBlocks
      .filter((block: any) => block.roomType !== "All")
      .map((block: any) => normalizeRoomType(block.roomType) || block.roomType)
  );

  const bookedCounts: Record<string, number> = createEmptyBookedCounts();
  activeOverlappingBookings.forEach((b: any) => {
    accumulateBookingRoomCounts(b, bookedCounts);
  });

  const heldCounts: Record<string, number> = createEmptyBookedCounts();
  activeHolds.forEach((hold: any) => {
    accumulateBookingRoomCounts(hold, heldCounts);
  });

  const restrictionBlockedCounts = computeRestrictionBlockedCounts(
    overlappingRestrictions
  );

  const remainingByType: Record<string, number> = {};
  for (const type of Object.keys(TOTAL_CAPACITIES)) {
    const restrictionBlock = restrictionBlockedCounts[type] || 0;
    const effectiveCap = Math.max(0, TOTAL_CAPACITIES[type as keyof typeof TOTAL_CAPACITIES] - restrictionBlock);
    const totalReserved = (bookedCounts[type] || 0) + (heldCounts[type] || 0);
    let remaining = Math.max(0, effectiveCap - totalReserved);

    if (isHotelFullyBlocked || blockedTypes.has(type)) {
      remaining = 0;
    }

    remainingByType[type] = remaining;
  }

  return {
    isHotelFullyBlocked,
    blockedTypes,
    bookedCounts,
    heldCounts,
    restrictionBlockedCounts,
    remainingByType,
  };
}

/**
 * Generates a collision-resistant booking ID: HD-YYYYMMDD-XXXXXX (16M+ combos per day).
 */
export function generateUniqueBookingId(checkIn: Date): string {
  const dateStr = checkIn.toISOString().split("T")[0].replace(/-/g, "");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `HD-${dateStr}-${suffix}`;
}
