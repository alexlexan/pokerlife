// api/src/lib/achievements/evaluate.ts — the rule of each trigger (pure). Moscow time = UTC+3, no DST (as lib/shop/month.ts).
import { prizeMonth } from "../shop/month";
import type { Update } from "./rows";

const MSK_MS = 3 * 3600_000;
const DAY_MS = 86_400_000;
export const BIG_STAKE = 500;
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

/** Updates for one user in one settled market. `sniperCurrent` = their running streak before it. */
export function settleUpdates(f: { result: MarketResult; staked: number; share: number }, sniperCurrent: number): Update[] {
  if (f.result === "LOSS") return [{ key: "sniper", current: 0 }];
  const run = sniperCurrent + 1;
  const ups: Update[] = [{ key: "bullseye", add: 1 }, { key: "sniper", set: run, current: run }];
  if (f.staked >= BIG_STAKE) ups.push({ key: "big-stake", set: 1 });
  if (f.share < CROWD_SHARE) ups.push({ key: "against-crowd", set: 1 });
  if (f.share < LUCKY_SHARE) ups.push({ key: "run-good", set: 1 });
  return ups;
}

export const mskHour = (d: Date): number => new Date(d.getTime() + MSK_MS).getUTCHours();
export const mskYear = (d: Date): number => new Date(d.getTime() + MSK_MS).getUTCFullYear();
/** Moscow calendar date, YYYY-MM-DD. */
export const mskDate = (d: Date): string => new Date(d.getTime() + MSK_MS).toISOString().slice(0, 10);
/** MSK date as yyyymmdd (UserAchievement.markDay: the quests' daily cap). */
export const mskDayNumber = (d: Date): number => Number(mskDate(d).replaceAll("-", ""));
/** Season = calendar year in Moscow; its first instant. */
export const seasonStart = (now: Date): Date => new Date(Date.UTC(mskYear(now), 0, 1) - MSK_MS);

/**
 * Progress to show: «Весь сезон» counts the current season only — its row keeps the season in `current`
 * (Update.period), so a row from a past season shows 0 (its earned tier stays). Other keys show `progress`.
 */
export const shownProgress = (key: string, row: { progress: number; current: number }, now: Date): number =>
  key === "whole-season" && row.current !== mskYear(now) ? 0 : row.progress;

/**
 * A granted check-in. `yesterdayAt`: when the previous bonus day's entry was made (null = none).
 * «Ранняя пташка» counts Moscow mornings, not entries: the bonus day is UTC (resets at 03:00 MSK), so yesterday's bonus
 * taken at 00:00–03:00 MSK and today's before 08:00 MSK fall in one Moscow morning. Only yesterday's entry can share
 * today's Moscow date, so it is the only one to compare with.
 */
export function checkinUpdates(o: { yesterdayAt: Date | null; regularCurrent: number; at: Date }): Update[] {
  const run = o.yesterdayAt ? o.regularCurrent + 1 : 1;
  const ups: Update[] = [{ key: "regular", set: run, current: run }];
  const sameMorning = o.yesterdayAt !== null && mskDate(o.yesterdayAt) === mskDate(o.at);
  if (mskHour(o.at) < EARLY_HOUR && !sameMorning) ups.push({ key: "early-bird", add: 1 });
  return ups;
}

export const wholeFestivalDone = (staked: number, total: number): boolean => total >= 2 && staked >= total;

/** Monthly ranking place → level: #1 = 3, top 10 = 2, top 100 = 1. */
export const championLevel = (rank: number): number => (rank === 1 ? 3 : rank <= 10 ? 2 : rank <= 100 ? 1 : 0);

export const insiderSteps = (u: { avatarUrl: string | null; nickname: string | null; telegramId: string | null }): number =>
  [u.avatarUrl, u.nickname, u.telegramId].filter(Boolean).length;

/**
 * «Год с нами» by Moscow calendar dates: reached once today's MSK date is on or after the MSK date of sign-up + 1 year
 * (29 February → 1 March). Not the exact instant: the daily job runs at 00:10 MSK and must award on the day itself.
 * Used by both the job and the backfill.
 */
export function anniversaryReached(createdAt: Date, now: Date): boolean {
  const [y, m, d] = mskDate(createdAt).split("-").map(Number);
  const due = new Date(Date.UTC(y + 1, m - 1, d)).toISOString().slice(0, 10);
  return mskDate(now) >= due;
}

/** Days of daily-job downtime the anniversary windows still catch up. */
export const ANNIVERSARY_MISSED_DAYS = 7;

/**
 * Sign-up ranges whose anniversary may be due now: for each past year k, this MSK day − k years, the
 * ANNIVERSARY_MISSED_DAYS before it (runs missed while the job was down) and one more day (29 February → 1 March).
 * The award is idempotent and anniversaryReached() decides; the backfill doesn't need windows (it checks any past date).
 */
export function anniversaryWindows(now: Date, firstUser: Date): { from: Date; to: Date }[] {
  const msk = new Date(now.getTime() + MSK_MS);
  const out: { from: Date; to: Date }[] = [];
  for (let k = 1; ; k++) {
    const day = Date.UTC(msk.getUTCFullYear() - k, msk.getUTCMonth(), msk.getUTCDate()) - MSK_MS;
    if (day + DAY_MS <= firstUser.getTime()) break;
    out.push({ from: new Date(day - (ANNIVERSARY_MISSED_DAYS + 1) * DAY_MS), to: new Date(day + DAY_MS) });
  }
  return out;
}

export const monthStartUtc = (month: string): Date => new Date(Date.parse(`${month}-01T00:00:00Z`) - MSK_MS);
export function nextMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/** Finished MSK months to rank: after `lastDone` (or from `firstMonth`) up to, not including, the current one. */
export function monthsToRun(lastDone: string | null, firstMonth: string, now: Date): string[] {
  const current = prizeMonth(now);
  const out: string[] = [];
  for (let m = lastDone ? nextMonth(lastDone) : firstMonth; m < current; m = nextMonth(m)) out.push(m);
  return out;
}
