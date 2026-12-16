// api/src/lib/achievements/history.ts — backfill: progress from a user's past stakes and check-ins (pure; queries in backfill.ts).
import type { MarketStatus } from "../../generated/prisma/client";
import { BIG_STAKE, CROWD_SHARE, EARLY_HOUR, LUCKY_SHARE, countsForAchievements, marketResult, utcDate, utcHour, utcYear, wholeFestivalDone } from "./evaluate";
import type { Update } from "./rows";

const DAY_MS = 86_400_000;

export type PastStake = {
  marketId: string;
  outcomeId: string;
  amount: number;
  createdAt: Date;
  market: { status: MarketStatus; winnerId: string | null; resolvedAt: Date | null; festivalId: string | null };
};
/** marketId → outcomeId → MarketOutcome.pool (final once the market closed). */
export type Pools = Map<string, Map<string, number>>;

/** `now` picks the current season: «Весь сезон» earns its tier from the best year, then shows this season's count. */
export function predictionUpdates(stakes: PastStake[], pools: Pools, festivalTotals: Map<string, number>, now: Date): Update[] {
  if (stakes.length === 0) return [];
  const byMarket = new Map<string, PastStake[]>();
  for (const s of stakes) byMarket.set(s.marketId, [...(byMarket.get(s.marketId) ?? []), s]);
  // markets with the minimum stake (MIN_ACHIEVEMENT_STAKE): the others don't count for any prediction achievement
  const counted = new Set([...byMarket].filter(([, l]) => countsForAchievements(l.reduce((n, x) => n + x.amount, 0))).map(([id]) => id));
  const settled = [...byMarket.values()]
    .filter((l) => counted.has(l[0].marketId))
    .filter((l) => l[0].market.status === "RESOLVED" && l[0].market.winnerId && l[0].market.resolvedAt)
    .sort((x, y) => x[0].market.resolvedAt!.getTime() - y[0].market.resolvedAt!.getTime() || (x[0].marketId < y[0].marketId ? -1 : 1));

  let wins = 0, run = 0, best = 0, crowd = 0, lucky = 0, big = 0;
  for (const lines of settled) {
    const { winnerId } = lines[0].market;
    const pool = pools.get(lines[0].marketId) ?? new Map<string, number>();
    const total = [...pool.values()].reduce((n, x) => n + x, 0);
    const onWinner = pool.get(winnerId!) ?? 0;
    const result = marketResult(lines, winnerId, onWinner === 0); // nobody on the winner = refund
    if (result === null) continue;
    if (result === "LOSS") {
      run = 0;
      continue;
    }
    wins++;
    run++;
    best = Math.max(best, run);
    const share = onWinner / total;
    if (share < CROWD_SHARE) crowd = 1;
    if (share < LUCKY_SHARE) lucky = 1;
    if (lines.reduce((n, l) => n + l.amount, 0) >= BIG_STAKE) big = 1;
  }

  const marketsByFestival = new Map<string, Set<string>>();
  const festivalsByYear = new Map<number, Set<string>>();
  // «Весь сезон» as the live trigger sees it: a stake counts for its year once the user's running total on that market
  // has reached MIN_ACHIEVEMENT_STAKE (the stake that crosses it and the later ones; earlier small ones don't)
  const running = new Map<string, number>();
  for (const s of [...stakes].sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime())) {
    const f = s.market.festivalId;
    if (!f || !counted.has(s.marketId) || s.market.status === "VOID" || s.market.status === "DRAFT") continue;
    marketsByFestival.set(f, (marketsByFestival.get(f) ?? new Set()).add(s.marketId));
    const total = (running.get(s.marketId) ?? 0) + s.amount;
    running.set(s.marketId, total);
    if (!countsForAchievements(total)) continue;
    const y = utcYear(s.createdAt);
    festivalsByYear.set(y, (festivalsByYear.get(y) ?? new Set()).add(f));
  }
  const festival = [...marketsByFestival].some(([f, ms]) => wholeFestivalDone(ms.size, festivalTotals.get(f) ?? 0)) ? 1 : 0;
  const thisYear = utcYear(now);
  const thisSeason = festivalsByYear.get(thisYear)?.size ?? 0;
  const [bestYear, bestSeason] = [...festivalsByYear].map(([y, fs]) => [y, fs.size] as const)
    .reduce((x, y) => (y[1] > x[1] ? y : x), [thisYear, thisSeason] as const);
  // a better past season first (its tier is earned), then this season's count as the progress (Update.period)
  const season: Update[] = bestYear !== thisYear ? [{ key: "whole-season", set: bestSeason, period: bestYear }] : [];
  season.push({ key: "whole-season", set: thisSeason, period: thisYear });

  return [
    { key: "first-stake", set: counted.size > 0 ? 1 : 0 },
    { key: "bullseye", set: wins },
    { key: "sniper", set: best, current: run },
    { key: "against-crowd", set: crowd },
    { key: "big-stake", set: big },
    { key: "run-good", set: lucky },
    { key: "whole-festival", set: festival },
    ...season,
  ];
}

/** CHECKIN entries (key checkin:<user>:<YYYY-MM-DD>): best and current run of bonus days, UTC dates with a bonus before 08:00 UTC. */
export function checkinHistoryUpdates(entries: { key: string; createdAt: Date }[]): Update[] {
  if (entries.length === 0) return [];
  const days = [...new Set(entries.map((e) => Date.parse(`${e.key.slice(-10)}T00:00:00Z`)))].sort((x, y) => x - y);
  let run = 0, best = 0, prev = Number.NaN;
  for (const d of days) {
    run = d - prev === DAY_MS ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  // distinct UTC dates (the bonus day is one per UTC date anyway)
  const early = new Set(entries.filter((e) => utcHour(e.createdAt) < EARLY_HOUR).map((e) => utcDate(e.createdAt))).size;
  return [{ key: "regular", set: best, current: run }, { key: "early-bird", set: early }];
}
