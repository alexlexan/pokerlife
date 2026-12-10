// api/src/lib/points/ledger.ts — the only writer of User.points: every change is one PointsEntry row.
import { randomUUID } from "crypto";
import type { Prisma, PointsReason } from "../../generated/prisma/client";
import { HttpError } from "../httpError";

export const SIGNUP_BONUS = 100;
export const CHECKIN_POINTS = 10;

export type Tx = Prisma.TransactionClient;

export interface PointsChange {
  userId: string;
  /** + credit, − debit; never 0. */
  delta: number;
  reason: PointsReason;
  /** Unique idempotency key (see PointsEntry.key in schema.prisma). */
  key: string;
  marketId?: string | null;
  note?: string | null;
}

/**
 * Call inside a transaction. Returns false when `key` was already applied (nothing changes).
 * Throws 409 not_enough_points when the balance would go below zero — the transaction then rolls back the entry.
 */
export async function applyPoints(tx: Tx, c: PointsChange): Promise<boolean> {
  if (!Number.isInteger(c.delta) || c.delta === 0) throw new Error(`applyPoints: bad delta ${c.delta}`);
  const inserted = await tx.$executeRaw`
    INSERT INTO "PointsEntry" ("id", "userId", "delta", "reason", "key", "marketId", "note", "createdAt")
    VALUES (${randomUUID()}, ${c.userId}, ${c.delta}, ${c.reason}::"PointsReason", ${c.key}, ${c.marketId ?? null}, ${c.note ?? null}, now())
    ON CONFLICT ("key") DO NOTHING`;
  if (inserted === 0) return false;
  const updated = await tx.$executeRaw`
    UPDATE "User" SET "points" = "points" + ${c.delta} WHERE "id" = ${c.userId} AND "points" + ${c.delta} >= 0`;
  if (updated === 0) throw new HttpError(409, "not_enough_points", "Not enough points");
  return true;
}

/** +100 once per user (lazy: called by every /me/* route and before a stake). */
export function grantSignupBonus(tx: Tx, userId: string): Promise<boolean> {
  return applyPoints(tx, { userId, delta: SIGNUP_BONUS, reason: "SIGNUP", key: `signup:${userId}` });
}
