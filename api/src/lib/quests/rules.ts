// api/src/lib/quests/rules.ts — the rules of the opt-in quests (pure): which counted ref a mark stands for, the daily
// caps, the night hours, the «Болельщик» streak. Times are the server's, Moscow = UTC+3 (as lib/achievements/evaluate.ts).
import { ACHIEVEMENTS, type Achievement } from "../achievements/catalog";
import { mskDate, mskDayNumber, mskHour } from "../achievements/evaluate";

export { mskDayNumber };

export type QuestKey = "reader" | "viewer" | "fan-live" | "night-session" | "all-rules" | "glossary";

/** Marks counted per user per quest per MSK date: the catalog's `dailyCap` (one place: the card shows it too). */
export const DAILY_CAP = Object.fromEntries(
  ACHIEVEMENTS.filter((a) => a.quest).map((a) => [a.key, a.dailyCap ?? 0]),
) as Record<QuestKey, number>;
export const isQuestKey = (k: string): k is QuestKey => Object.hasOwn(DAILY_CAP, k);

export const NIGHT_FROM = 2;
export const NIGHT_TO = 6;
/** «Ночная сессия»: 02:00–05:59 Moscow time, by the server clock. */
export const isNight = (now: Date): boolean => {
  const h = mskHour(now);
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
      return { dedupe: `${ref}@${at ?? mskDate(now)}` }; // one broadcast once
    }
    case "fan-live": return ctx.festivals.has(ref) ? { dedupe: `${ref}:${mskDate(now)}` } : { status: "not_live" };
    case "night-session": {
      const [kind, id] = [ref.slice(0, 2), ref.slice(2)];
      if (kind !== "s:" && kind !== "f:") return { status: "invalid" };
      if (!isNight(now)) return { status: "not_night" };
      const live = kind === "s:" ? ctx.streams.has(id) : ctx.festivals.has(id);
      return live ? { dedupe: mskDate(now) } : { status: "not_live" };
    }
  }
}

/** «Болельщик»: consecutive MSK dates of one festival ending today. */
export const fanStreak = (yesterday: boolean, dayBefore: boolean): number => (yesterday ? (dayBefore ? 3 : 2) : 1);

/** «N / M» target: the next tier's threshold, or the last one once every tier is reached. */
export const questTarget = (a: Pick<Achievement, "tiers">, tier: number): number =>
  (a.tiers[tier] ?? a.tiers[a.tiers.length - 1]).threshold;
