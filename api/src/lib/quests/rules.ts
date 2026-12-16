// api/src/lib/quests/rules.ts — the rules of the opt-in quests (pure): which counted ref a mark stands for, the daily
// caps, the night hours, the «Болельщик» streak. Times are the server's, in UTC (as lib/achievements/evaluate.ts).
import { ACHIEVEMENTS, type Achievement } from "../achievements/catalog";
import { utcDate, utcDayNumber, utcHour } from "../achievements/evaluate";

export { utcDayNumber };

export type QuestKey = "reader" | "viewer" | "fan-live" | "night-session" | "all-rules" | "glossary";

/** Marks counted per user per quest per UTC date: the catalog's `dailyCap` (one place: the card shows it too). */
export const DAILY_CAP = Object.fromEntries(
  ACHIEVEMENTS.filter((a) => a.quest).map((a) => [a.key, a.dailyCap ?? 0]),
) as Record<QuestKey, number>;
export const isQuestKey = (k: string): k is QuestKey => Object.hasOwn(DAILY_CAP, k);

/** The minimum time on the page per mark, seconds: the catalog's `dwellSec` (the site reads it via GET /me/quests). */
export const DWELL_SEC = Object.fromEntries(
  ACHIEVEMENTS.filter((a) => a.quest).map((a) => [a.key, a.dwellSec ?? 0]),
) as Record<QuestKey, number>;

/** Pace: mark slots a quest may bank (an honest offline queue still counts after reconnecting). */
export const PACE_BANK = 3;
/**
 * Server-side pace, a token bucket kept in one timestamp per quest row (`UserAchievement.paceAt`, GCRA style): the
 * quest earns one slot per `dwellSec` of wall time, at most PACE_BANK banked; slots now = (now − paceAt) / dwell.
 * Taking a quest for the first time sets paceAt = now (no slot: the first mark needs one full dwell after «Взять», as
 * the site's tracker starts counting only then, so a script can't take and mark at once); dropping and taking again
 * keep it, so take/drop never refills the bucket. A row with no paceAt (taken before the column existed) has one slot. Returns the new paceAt after spending one slot, or null when none is left.
 */
export function paceTake(key: QuestKey, paceAt: Date | null, now: Date): Date | null {
  const d = DWELL_SEC[key] * 1000;
  const at = paceAt?.getTime() ?? now.getTime() - d;
  if (now.getTime() - at < d) return null;
  return new Date(Math.max(at, now.getTime() - PACE_BANK * d) + d);
}
/** paceAt for a quest taken the first time: no slot yet, the first one comes a dwell later. */
export const paceStart = (now: Date): Date => new Date(now.getTime());
/** Seconds until the next slot (≥ 1): `too_fast` marks tell the site when to resend. */
export const paceWait = (key: QuestKey, paceAt: Date | null, now: Date): number =>
  paceAt ? Math.max(1, Math.ceil((paceAt.getTime() + DWELL_SEC[key] * 1000 - now.getTime()) / 1000)) : 1;

export const NIGHT_FROM = 2;
export const NIGHT_TO = 6;
/** «Ночная сессия»: 02:00–05:59 UTC, by the server clock. */
export const isNight = (now: Date): boolean => {
  const h = utcHour(now);
  return h >= NIGHT_FROM && h < NIGHT_TO;
};
/** YYYY-MM-DD `n` days before `day`. */
export const prevDay = (day: string, n: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

/** What a mark may point at right now (lib/quests/refs.ts builds it). streams: id → startedAt ms (null if unknown).
 *  posts: news-feed posts only (routes/posts.ts isNewsFeedPost). */
export type RefContext = {
  posts: ReadonlySet<string>;
  streams: ReadonlyMap<string, number | null>;
  festivals: ReadonlySet<string>;
  games: ReadonlySet<string>;
  terms: ReadonlySet<string>;
};
export type RefCheck = { dedupe: string } | { status: "invalid" | "not_live" | "not_night" };

/** The UserQuestRef.ref a mark counts as (the server-side dedupe), or why it doesn't count. */
export function dedupeRef(key: QuestKey, ref: string, ctx: RefContext, now: Date): RefCheck {
  switch (key) {
    case "reader": return ctx.posts.has(ref) ? { dedupe: ref } : { status: "invalid" };
    case "all-rules": return ctx.games.has(ref) ? { dedupe: ref } : { status: "invalid" };
    case "glossary": return ctx.terms.has(ref) ? { dedupe: ref } : { status: "invalid" };
    case "viewer": {
      if (!ctx.streams.has(ref)) return { status: "not_live" };
      const at = ctx.streams.get(ref);
      return { dedupe: `${ref}@${at ?? utcDate(now)}` }; // one broadcast once
    }
    case "fan-live": return ctx.festivals.has(ref) ? { dedupe: `${ref}:${utcDate(now)}` } : { status: "not_live" };
    case "night-session": {
      const [kind, id] = [ref.slice(0, 2), ref.slice(2)];
      if (kind !== "s:" && kind !== "f:") return { status: "invalid" };
      if (!isNight(now)) return { status: "not_night" };
      const live = kind === "s:" ? ctx.streams.has(id) : ctx.festivals.has(id);
      return live ? { dedupe: utcDate(now) } : { status: "not_live" };
    }
  }
}

/** «Ночная сессия» proves its time on the page on the server: the first mark of a ref this night is stored as a pending
 *  UserQuestRef (`pending:<ref>`, its createdAt = the start) and answered `started` (the site's start mark, `start: true`)
 *  or `too_fast` for the whole dwell (a final mark whose start got lost); a mark of the same ref at least dwellSec later,
 *  the same night, counts. Pending rows go with the quest's refs when it finishes. */
export const pendingRef = (ref: string): string => `pending:${ref}`;
export type NightStep = { step: "start" } | { step: "wait"; retryIn: number } | { step: "count" };
/** What a night mark (already checked: night now, live) does, given its pending start (null: none). */
export function nightStep(pendingAt: Date | null, now: Date): NightStep {
  if (!pendingAt || !isNight(pendingAt) || utcDate(pendingAt) !== utcDate(now) || pendingAt > now) return { step: "start" };
  const left = DWELL_SEC["night-session"] * 1000 - (now.getTime() - pendingAt.getTime());
  return left > 0 ? { step: "wait", retryIn: Math.max(1, Math.ceil(left / 1000)) } : { step: "count" };
}

/** «Болельщик»: consecutive UTC dates of one festival ending today. */
export const fanStreak = (yesterday: boolean, dayBefore: boolean): number => (yesterday ? (dayBefore ? 3 : 2) : 1);

/** «N / M» target: the next tier's threshold, or the last one once every tier is reached. */
export const questTarget = (a: Pick<Achievement, "tiers">, tier: number): number =>
  (a.tiers[tier] ?? a.tiers[a.tiers.length - 1]).threshold;
