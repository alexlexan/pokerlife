// api/src/lib/playerTotals.ts — the profile's money figures. totalLive/totalOnline/bestCash are stored summary fields
// that only the Hendon Mob refresh writes; Hendon Mob has no online results for most of our players, so online scores
// added as results (GGMillion$, The Venom…) never reached the profile (Dmitrii Kravchenko, 12.12: $3.9M online missing).
// The profile now derives them from the results themselves; stored values still win when they are larger (Hendon Mob
// may count results we do not hold).

/** null/0 → null, otherwise the number. */
const positive = (n: number | null | undefined): number | null => (n != null && n > 0 ? n : null);

/** The larger of two optional amounts; null when neither is positive. */
const larger = (a: number | null | undefined, b: number | null | undefined): number | null => {
  const x = positive(a);
  const y = positive(b);
  return x == null ? y : y == null ? x : Math.max(x, y);
};

/**
 * totalOnline: the sum of the player's online results (USD) or the stored value, whichever is larger.
 * bestCash: the biggest single prize of all results (live and online) or the stored value, whichever is larger.
 */
export function playerTotals(
  stored: { totalOnline: number | null; bestCash: number | null },
  onlineResultsSumUsd: number | null,
  bestResultPrizeUsd: number | null,
): { totalOnline: number | null; bestCash: number | null } {
  return {
    totalOnline: larger(stored.totalOnline, onlineResultsSumUsd),
    bestCash: larger(stored.bestCash, bestResultPrizeUsd),
  };
}
