// api/src/lib/points/referral.ts — the inviter's 10% of what a friend earns (roadmap: my-profile, «Referral»).
import { applyPoints, type Tx } from "./ledger";

export const REFERRAL_PERCENT = 10;

/** The inviter's share of `earned` points: 10%, rounded down; 0 when nothing was earned. */
export const referralShare = (earned: number): number => (earned > 0 ? Math.floor((earned * REFERRAL_PERCENT) / 100) : 0);

export type ReferralSource = "CHECKIN" | "QUIZ" | "PAYOUT";

export type EarningForReferral = {
  friendId: string;
  /** Points the friend earned: the check-in/quiz delta, or the profit in a resolved market (Σ payouts − Σ stakes). */
  earned: number;
  source: ReferralSource;
  /** Key of the friend's own ledger entry (a settled market: `settle:<marketId>:<userId>`); the share uses `ref:<sourceKey>`, so it is written once. */
  sourceKey: string;
  marketId?: string | null;
};

/**
 * Row-locks these users (FOR UPDATE) in one global order — by id — so transactions that write several balances
 * (a payout + the inviter's share) never wait on each other in a cycle. Call before the first balance write.
 */
export async function lockUsers(tx: Tx, ids: Iterable<string | null | undefined>): Promise<void> {
  const list = [...new Set([...ids].filter((x): x is string => !!x))].sort();
  if (list.length === 0) return;
  await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ANY(${list}) ORDER BY "id" FOR UPDATE`;
}

/**
 * Locks the user and their inviter (if any) in id order: for a check-in or quiz that may credit the inviter. Returns the
 * inviter id, as it is under the lock.
 * The first read is unlocked: POST /me/referrer may link an inviter while we wait for the user's row. So it is read
 * again under the lock; a changed value can only be a new link (referredById is set once, from null), so the new
 * inviter is locked then, after the user — out of id order, but only in this one-off race (a deadlock there is caught
 * by Postgres and rolls back one transaction, never a wrong balance).
 */
export async function lockWithInviter(tx: Tx, userId: string): Promise<string | null> {
  const read = async () => (await tx.user.findUnique({ where: { id: userId }, select: { referredById: true } }))?.referredById ?? null;
  const before = await read();
  await lockUsers(tx, [userId, before]);
  const now = await read();
  if (now !== before) await lockUsers(tx, [now]);
  return now;
}

/**
 * Call in the transaction that wrote the earning, after lockUsers/lockWithInviter. Returns the points credited (0 = none: no inviter, a ban on
 * either side, a share below 1, or the share was already written).
 */
export async function creditReferrer(tx: Tx, e: EarningForReferral): Promise<number> {
  const share = referralShare(e.earned);
  if (share < 1) return 0;
  const friend = await tx.user.findUnique({
    where: { id: e.friendId },
    select: { bannedAt: true, referredById: true, referredBy: { select: { bannedAt: true } } },
  });
  if (!friend?.referredById || friend.bannedAt || !friend.referredBy || friend.referredBy.bannedAt) return 0;
  const applied = await applyPoints(tx, {
    userId: friend.referredById,
    delta: share,
    reason: "REFERRAL",
    key: `ref:${e.sourceKey}`,
    note: e.source,
    marketId: e.marketId ?? null,
    fromUserId: e.friendId,
  });
  return applied ? share : 0;
}
