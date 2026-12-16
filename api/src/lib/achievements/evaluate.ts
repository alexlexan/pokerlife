// api/src/lib/achievements/evaluate.ts — the rule of each trigger (pure). Every time rule is UTC (the site is
// international; the daily bonus day is UTC too).
import type { Update } from "./rows";

const DAY_MS = 86_400_000;
export const BIG_STAKE = 500;
/**
 * The prediction achievements (Первый прогноз, В точку, Снайпер, Против толпы, Крупная ставка, Ран гуд, Весь фестиваль,
 * Весь сезон) count a market only when the user's total stake on it is at least this much (owner, 2026-12-14). A market
 * below it is skipped like a void one: it neither advances nor breaks the «Снайпер» run.
 */
export const MIN_ACHIEVEMENT_STAKE = 10;
export const countsForAchievements = (staked: number): boolean => staked >= MIN_ACHIEVEMENT_STAKE;
export const CROWD_SHARE = 0.2;
export const LUCKY_SHARE = 0.05;
export const EARLY_HOUR = 8;
export const RECRUIT_DAYS = 3;
export const FIRST_USERS = 1000;

export type MarketResult = "WIN" | "LOSS";
export type Line = { outcomeId: string; amount: number };

/** null = the market doesn't count (void or refund). A hedge (also on another outcome) is a LOSS. */
export function marketResult(lines: Line[], winnerId: string | null, refund: boolean): MarketResult | null {
  if (refund || winnerId === null || lines.length === 0) return null;
  return lines.every((l) => l.outcomeId === winnerId) ? "WIN" : "LOSS";
}

/** The winning outcome's part of the market's whole pool (0..1). */
export function winnerShare(stakes: Line[], winnerId: string): number {
  const total = stakes.reduce((n, s) => n + s.amount, 0);
  const won = stakes.filter((s) => s.outcomeId === winnerId).reduce((n, s) => n + s.amount, 0);
  return total > 0 ? won / total : 0;
}

/** Updates for one user in one settled market. `sniperCurrent` = their running streak before it. `staked` = their total on it. */
export function settleUpdates(f: { result: MarketResult; staked: number; share: number }, sniperCurrent: number): Update[] {
  if (!countsForAchievements(f.staked)) return [];
  if (f.result === "LOSS") return [{ key: "sniper", current: 0 }];
  const run = sniperCurrent + 1;
  const ups: Update[] = [{ key: "bullseye", add: 1 }, { key: "sniper", set: run, current: run }];
  if (f.staked >= BIG_STAKE) ups.push({ key: "big-stake", set: 1 });
  if (f.share < CROWD_SHARE) ups.push({ key: "against-crowd", set: 1 });
  if (f.share < LUCKY_SHARE) ups.push({ key: "run-good", set: 1 });
  return ups;
}

export const utcHour = (d: Date): number => d.getUTCHours();
export const utcYear = (d: Date): number => d.getUTCFullYear();
/** UTC calendar date, YYYY-MM-DD. */
export const utcDate = (d: Date): string => d.toISOString().slice(0, 10);
/** UTC month, YYYY-MM («Чемпион месяца»). */
export const utcMonth = (d: Date): string => d.toISOString().slice(0, 7);
/** UTC date as yyyymmdd (UserAchievement.markDay: the quests' daily cap). */
export const utcDayNumber = (d: Date): number => Number(utcDate(d).replaceAll("-", ""));
/** Season = calendar year in UTC; its first instant. */
export const seasonStart = (now: Date): Date => new Date(Date.UTC(utcYear(now), 0, 1));

/**
 * Progress to show: «Весь сезон» counts the current season only — its row keeps the season in `current`
 * (Update.period), so a row from a past season shows 0 (its earned tier stays). Other keys show `progress`.
 */
export const shownProgress = (key: string, row: { progress: number; current: number }, now: Date): number =>
  key === "whole-season" && row.current !== utcYear(now) ? 0 : row.progress;

/**
 * A granted check-in. `yesterdayAt`: when the previous bonus day's entry was made (null = none).
 * «Ранняя пташка»: a bonus taken before 08:00 UTC. The bonus day is the UTC date too, so one bonus per date: every
 * early bonus is another early date.
 */
export function checkinUpdates(o: { yesterdayAt: Date | null; regularCurrent: number; at: Date }): Update[] {
  const run = o.yesterdayAt ? o.regularCurrent + 1 : 1;
  const ups: Update[] = [{ key: "regular", set: run, current: run }];
  if (utcHour(o.at) < EARLY_HOUR) ups.push({ key: "early-bird", add: 1 });
  return ups;
}

export const wholeFestivalDone = (staked: number, total: number): boolean => total >= 2 && staked >= total;

/** Monthly ranking place → level: #1 = 3, top 10 = 2, top 100 = 1. */
export const championLevel = (rank: number): number => (rank === 1 ? 3 : rank <= 10 ? 2 : rank <= 100 ? 1 : 0);

export const insiderSteps = (u: { avatarUrl: string | null; nickname: string | null; telegramId: string | null }): number =>
  [u.avatarUrl, u.nickname, u.telegramId].filter(Boolean).length;

/**
 * «Год с нами» by UTC calendar dates: reached once today's UTC date is on or after the UTC date of sign-up + 1 year
 * (29 February → 1 March). Not the exact instant: the daily job runs at 00:10 UTC and must award on the day itself.
 * Used by both the job and the backfill.
 */
export function anniversaryReached(createdAt: Date, now: Date): boolean {
  const [y, m, d] = utcDate(createdAt).split("-").map(Number);
  const due = new Date(Date.UTC(y + 1, m - 1, d)).toISOString().slice(0, 10);
  return utcDate(now) >= due;
}

/** Days of daily-job downtime the anniversary windows still catch up. */
export const ANNIVERSARY_MISSED_DAYS = 7;

/**
 * Sign-up ranges whose anniversary may be due now: for each past year k, this UTC day − k years, the
 * ANNIVERSARY_MISSED_DAYS before it (runs missed while the job was down) and one more day (29 February → 1 March).
 * The award is idempotent and anniversaryReached() decides; the backfill doesn't need windows (it checks any past date).
 */
export function anniversaryWindows(now: Date, firstUser: Date): { from: Date; to: Date }[] {
  const out: { from: Date; to: Date }[] = [];
  for (let k = 1; ; k++) {
    const day = Date.UTC(now.getUTCFullYear() - k, now.getUTCMonth(), now.getUTCDate());
    if (day + DAY_MS <= firstUser.getTime()) break;
    out.push({ from: new Date(day - (ANNIVERSARY_MISSED_DAYS + 1) * DAY_MS), to: new Date(day + DAY_MS) });
  }
  return out;
}

export const monthStartUtc = (month: string): Date => new Date(Date.parse(`${month}-01T00:00:00Z`));
export function nextMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/** Finished UTC months to rank: after `lastDone` (or from `firstMonth`) up to, not including, the current one. */
export function monthsToRun(lastDone: string | null, firstMonth: string, now: Date): string[] {
  const current = utcMonth(now);
  const out: string[] = [];
  for (let m = lastDone ? nextMonth(lastDone) : firstMonth; m < current; m = nextMonth(m)) out.push(m);
  return out;
}
