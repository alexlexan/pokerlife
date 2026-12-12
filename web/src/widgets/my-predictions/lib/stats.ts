import type { Market, MyStake } from "@/types/api";

export const splitMarkets = (markets: Market[]) => ({
  active: markets.filter((m) => m.status === "OPEN" || m.status === "CLOSED"),
  settled: markets.filter((m) => m.status === "RESOLVED" || m.status === "VOID"),
});

export type PredictionStats = { guessed: number; resolved: number; waiting: number; openMarkets: number; profit: number };

export const predictionStats = (markets: Market[], stakes: MyStake[]): PredictionStats => {
  const resolved = markets.filter((m) => m.status === "RESOLVED");
  const resolvedSlugs = new Set(resolved.map((m) => m.slug));
  const guessed = resolved.filter((m) => stakes.some((s) => s.market.slug === m.slug && s.outcome.id === m.winnerId)).length;
  const profit = stakes.filter((s) => resolvedSlugs.has(s.market.slug)).reduce((sum, s) => sum + (s.payout ?? 0) - s.amount, 0);
  return {
    guessed,
    resolved: resolved.length,
    waiting: markets.filter((m) => m.status === "CLOSED").length,
    openMarkets: markets.filter((m) => m.status === "OPEN" || m.status === "CLOSED").length,
    profit,
  };
};
