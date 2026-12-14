import type { Player, PlayerResult } from "@/types/api";

/** Players by career live earnings, best first; unknown earnings last. */
export const rankByEarnings = (players: Player[]): Player[] => {
  return [...players].sort((a, b) => (b.totalEarnings ?? -1) - (a.totalEarnings ?? -1));
};

/** Prize in USD for sums and comparisons (the API's prizeUsd; a prize in an unknown currency counts as 0). */
const prizeInUsd = (r: PlayerResult): number => r.prizeUsd ?? 0;

/** Yearly live earnings, in USD. */
export const earningsByYear = (results: PlayerResult[]): { year: number; total: number }[] => {
  const byYear = new Map<number, number>();
  for (const r of results) {
    if (!r.date || r.online) continue;
    const year = new Date(r.date).getUTCFullYear();
    byYear.set(year, (byYear.get(year) ?? 0) + prizeInUsd(r));
  }
  return [...byYear.entries()].sort(([a], [b]) => a - b).map(([year, total]) => ({ year, total }));
};

export const finalTables = (results: PlayerResult[]): number => {
  return results.filter((r) => !r.online && r.position != null && r.position >= 1 && r.position <= 9).length;
};

export const bestResult = (results: PlayerResult[]): PlayerResult | null => {
  return results.reduce<PlayerResult | null>((best, r) => (!r.online && prizeInUsd(r) > (best ? prizeInUsd(best) : 0) ? r : best), null);
};
