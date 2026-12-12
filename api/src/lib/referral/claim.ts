// api/src/lib/referral/claim.ts — may this user be linked to the inviter from their /r/<code> link?
export const REFERRAL_WINDOW_DAYS = 7;

export type ClaimUser = { id: string; referredById: string | null; createdAt: Date };
export type ClaimInviter = { id: string; bannedAt: Date | null; referredById: string | null };
export type ClaimResult = { ok: true } | { ok: false; reason: "unknown" | "self" | "already" | "cycle" | "too_late" };

/** A banned inviter reads as unknown: the link stops working, nothing tells the friend why. */
export function canLinkReferrer(me: ClaimUser, inviter: ClaimInviter | null, now: Date): ClaimResult {
  if (me.referredById) return { ok: false, reason: "already" };
  if (now.getTime() - me.createdAt.getTime() > REFERRAL_WINDOW_DAYS * 86_400_000) return { ok: false, reason: "too_late" };
  if (!inviter || inviter.bannedAt) return { ok: false, reason: "unknown" };
  if (inviter.id === me.id) return { ok: false, reason: "self" };
  if (inviter.referredById === me.id) return { ok: false, reason: "cycle" };
  return { ok: true };
}
