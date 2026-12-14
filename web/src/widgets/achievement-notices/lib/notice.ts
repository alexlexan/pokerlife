// web/src/widgets/achievement-notices/lib/notice.ts — what the notices show (pure). Design: Doop Tg51hCVTgE;
// plan docs/superpowers/plans/2026-12-14-achievement-notices.md.
import type { AchievementMedal, UnseenAchievement } from "@/types/api";

export type Notice = UnseenAchievement;

/** One notice = one key at one tier. */
export const noticeId = (n: Pick<Notice, "key" | "tier">): string => `${n.key}:${n.tier}`;

/** Toast lifetime by level (moments close by hand). */
export const TOAST_MS = { quiet: 6000, shine: 8000 } as const;

/** Toasts at once: the front one + two peeking under it; more are folded into «ещё N». */
export const MAX_TOASTS = 3;

export type Split = { moments: Notice[]; toasts: Notice[]; folded: { count: number; points: number } };

/** `queued` = toasts already waiting or on screen. */
export const split = (fresh: Notice[], queued: number): Split => {
  const moments = fresh.filter((n) => n.level === "moment");
  const rest = fresh.filter((n) => n.level !== "moment");
  const free = Math.max(MAX_TOASTS - queued, 0);
  const toasts = rest.slice(0, free);
  const over = rest.slice(free);
  return { moments, toasts, folded: { count: over.length, points: over.reduce((s, n) => s + n.points, 0) } };
};

/** The small caps line above the title (messages achievements.notice.kicker.*). */
export type Kicker = { id: "secret" | "special" | "single" } | { id: "tier" | "first"; medal: AchievementMedal };

export const kicker = (n: Notice): Kicker => {
  if (n.achievement.secret) return { id: "secret" };
  if (n.achievement.rarity === "special") return { id: "special" };
  if (n.achievement.tiers.length === 1) return { id: "single" };
  return n.tier > 1 ? { id: "tier", medal: n.medal } : { id: "first", medal: n.medal };
};

/** «До золота — 150» (messages achievements.notice.next*). */
export type NextLine = { id: "nextSilver" | "nextGold"; n: number } | { id: "nextLabel"; label: string; labelEn: string | null };

export const nextLine = (n: Notice): NextLine | null => {
  const next = n.next;
  if (!next) return null;
  if (next.label) return { id: "nextLabel", label: next.label, labelEn: next.labelEn };
  if (next.left === null) return null;
  return { id: next.medal === "gold" ? "nextGold" : "nextSilver", n: next.left };
};

/** The tier ladder of the shine toast: one pip per tier, lit up to the reached one. */
export const ladder = (n: Notice): AchievementMedal[] =>
  n.achievement.tiers.map((_, i) => {
    if (i >= n.tier) return "locked";
    const left = n.achievement.tiers.length - (i + 1);
    return left <= 0 ? "gold" : left === 1 ? "silver" : "bronze";
  });
