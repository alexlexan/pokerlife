// api/src/lib/points/referral.ts — the inviter's 10% of what a friend earns (roadmap: my-profile, «Referral»).
import { applyPoints, type Tx } from "./ledger";

export const REFERRAL_PERCENT = 10;

/** The inviter's share of `earned` points: 10%, rounded down; 0 when nothing was earned. */
export const referralShare = (earned: number): number => (earned > 0 ? Math.floor((earned * REFERRAL_PERCENT) / 100) : 0);

export type ReferralSource = "CHECKIN" | "QUIZ" | "PAYOUT";

export type EarningForReferral = {
  friendId: string;
  /** Points the friend earned: the check-in/quiz delta, or a won stake's profit (payout − amount). */
  earned: number;
  source: ReferralSource;
  /** Key of the friend's own ledger entry; the share uses `ref:<sourceKey>`, so it is written once. */
  sourceKey: string;
  marketId?: string | null;
};

/**
 * Call in the transaction that wrote the earning. Returns the points credited (0 = none: no inviter, a ban on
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
