// api/src/lib/achievements/rows.ts — what one update does to one progress row (pure).
import type { Achievement } from "./catalog";

export type Row = { progress: number; current: number; tier: number };
export const EMPTY_ROW: Row = { progress: 0, current: 0, tier: 0 };

/**
 * set: a recomputed value — progress becomes max(old, set), so earned progress never goes down.
 * add: +n to the counter. current: the new running streak (regular, sniper).
 * period: progress counted within a period (only «Весь сезон»: the MSK year), stored in `current`. The one exception
 * to «progress never goes down»: when the period differs from the stored one, progress restarts from this update
 * (base 0). The tier never goes down, so a past season's earned tier stays.
 */
export type Update = { key: string; set?: number; add?: number; current?: number; period?: number };

export const tierFor = (a: Pick<Achievement, "tiers">, progress: number): number =>
  a.tiers.filter((t) => progress >= t.threshold).length;

export function nextRow(a: Pick<Achievement, "tiers">, before: Row, u: Update): { row: Row; newTiers: number[] } {
  const newPeriod = u.period !== undefined && u.period !== before.current;
  let progress = (newPeriod ? 0 : before.progress) + (u.add ?? 0);
  if (u.set !== undefined) progress = Math.max(progress, u.set);
  const tier = Math.max(before.tier, tierFor(a, progress));
  const newTiers: number[] = [];
  for (let n = before.tier + 1; n <= tier; n++) newTiers.push(n);
  return { row: { progress, current: u.period ?? u.current ?? before.current, tier }, newTiers };
}

export const sameRow = (x: Row, y: Row) => x.progress === y.progress && x.current === y.current && x.tier === y.tier;
