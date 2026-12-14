// api/src/lib/achievements/notice.ts — how loud a reached tier is announced on the site and what comes next (pure).
// Design: Doop Tg51hCVTgE «Очки — уведомление «задание выполнено»»; owner decisions 2026-12-14 in
// docs/superpowers/plans/2026-12-14-achievement-notices.md.
import { maxTier, type Achievement } from "./catalog";
import { medalOf, type Medal } from "./medal";

/** quiet = toast 6 s; shine = toast with a shine and the tier ladder, 8 s; moment = full-screen, closed by hand. */
export type NoticeLevel = "quiet" | "shine" | "moment";

export function noticeLevel(a: Achievement, tier: number): NoticeLevel {
  if (a.secret || a.rarity === "special") return "moment";
  // one step: the ring is gold, but it's a small thing — a quiet toast
  if (maxTier(a) === 1) return "quiet";
  const medal = medalOf(a, tier);
  return medal === "gold" ? "moment" : medal === "silver" ? "shine" : "quiet";
}

export type NextGoal = { medal: Medal; left: number | null; label: string | null; labelEn: string | null };

/** The next tier after `tier`: its medal and how much is left (or its label); null at the last tier. */
export function nextGoal(a: Achievement, tier: number, progress: number): NextGoal | null {
  const next = a.tiers[tier];
  if (!next) return null;
  return {
    medal: medalOf(a, tier + 1),
    left: next.label ? null : Math.max(next.threshold - progress, 1),
    label: next.label ?? null,
    labelEn: next.labelEn ?? null,
  };
}

/** Points of tiers from+1..to (a key that went up several tiers before it was shown). */
export const pointsBetween = (a: Achievement, from: number, to: number): number =>
  a.tiers.slice(from, to).reduce((s, t) => s + t.points, 0);
