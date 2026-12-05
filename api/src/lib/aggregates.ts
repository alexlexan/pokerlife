/** Pure aggregation helpers for API responses (unit-tested in aggregates.test.ts). */
import { toUsd } from "./fx";

/**
 * A UTC calendar month `offset` months from `now`'s (0 = this month, -1 = the previous one): its `[gte, lt)` bounds
 * and its "YYYY-MM" key.
 */
export function monthRangeUTC(now: Date = new Date(), offset = 0): { gte: Date; lt: Date; month: string } {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + offset;
  const gte = new Date(Date.UTC(y, m, 1));
  return { gte, lt: new Date(Date.UTC(y, m + 1, 1)), month: gte.toISOString().slice(0, 7) };
}

export interface MonthBest {
  tournament: string;
  seriesName: string | null;
  position: number | null;
  prizeUsd: number | null;
}

/**
 * «Игрок месяца» leaders: the month sums (already ordered, best first) joined to their player rows, in the sums'
 * order, each with `monthEarnings`, `monthCashes` and `monthBest` — the player's biggest cash of the month, taken
 * from `cashes` (this month's live cashes of these players, ordered by prizeUsd desc: the first row per player
 * wins). Sums whose player row is missing are skipped.
 */
export function joinMonthLeaders<P extends { id: string }>(
  sums: { playerId: string; _sum: { prizeUsd: number | null }; _count?: { _all: number } }[],
  players: P[],
  cashes: {
    playerId: string;
    tournamentName: string | null;
    seriesName: string | null;
    position: number | null;
    prizeUsd: number | null;
  }[] = [],
): (P & { monthEarnings: number; monthCashes: number; monthBest: MonthBest | null })[] {
  const byId = new Map(players.map((p) => [p.id, p]));
  const best = new Map<string, MonthBest>();
  for (const c of cashes) {
    if (best.has(c.playerId)) continue;
    best.set(c.playerId, {
      tournament: c.tournamentName ?? c.seriesName ?? "",
      seriesName: c.seriesName,
      position: c.position,
      prizeUsd: c.prizeUsd,
    });
  }
  return sums.flatMap((s) => {
    const p = byId.get(s.playerId);
    return p
      ? [{ ...p, monthEarnings: s._sum.prizeUsd ?? 0, monthCashes: s._count?._all ?? 0, monthBest: best.get(s.playerId) ?? null }]
      : [];
  });
}

/**
 * Prize totals per player in USD: the stored `prizeUsd` when selected, else `prize` converted from its currency
 * (no currency = USD). Rows in an unknown currency count as 0.
 */
export function sumPrizesByPlayer(
  rows: { playerId: string; prizeUsd?: number | null; prize?: number | null; currency?: string | null }[],
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const r of rows) {
    const usd = r.prizeUsd !== undefined ? r.prizeUsd : toUsd(r.prize, r.currency);
    totals.set(r.playerId, (totals.get(r.playerId) ?? 0) + (usd ?? 0));
  }
  return totals;
}

/**
 * Totals of a festival over its events. `prizePool` is in USD: the stored `prizePoolUsd` when selected,
 * else converted from the event's own currency; pools in an unknown currency are left out.
 */
export function festivalTotals(
  events: { prizePool: number | null; prizePoolUsd?: number | null; currency?: string | null; entries: number | null }[],
): {
  prizePool: number | null;
  entries: number | null;
} {
  const sum = (values: (number | null)[]) => {
    const known = values.filter((v): v is number => v != null);
    return known.length ? known.reduce((a, b) => a + b, 0) : null;
  };
  const usd = events.map((e) => (e.prizePoolUsd !== undefined ? e.prizePoolUsd : toUsd(e.prizePool, e.currency)));
  return { prizePool: sum(usd), entries: sum(events.map((e) => e.entries)) };
}

/**
 * A festival's guarantee in USD, for comparing series across currencies: its own guarantee, else the biggest
 * event guarantee (in the event's currency). Null when none is known or the currency is not in the FX table.
 */
export function festivalGuaranteeUsd(f: {
  guarantee: number | null;
  guaranteeCurrency: string | null;
  events: { guarantee: number | null; currency?: string | null }[];
}): number | null {
  if (f.guarantee != null && f.guarantee > 0) return toUsd(f.guarantee, f.guaranteeCurrency);
  const usd = f.events
    .filter((e) => e.guarantee != null && e.guarantee > 0)
    .map((e) => toUsd(e.guarantee, e.currency))
    .filter((v): v is number => v != null);
  return usd.length ? Math.max(...usd) : null;
}

export type FieldKind = "string" | "number" | "int";
export type PickedFields<S extends Record<string, FieldKind>> = {
  [K in keyof S]?: (S[K] extends "string" ? string : number) | null;
};

/**
 * Copies whitelisted keys present in `body`, validating their type.
 * `undefined` is dropped, `null` is kept (clears the column); "int" means a non-negative integer.
 */
export function pickFields<S extends Record<string, FieldKind>>(
  body: Record<string, unknown>,
  spec: S,
): { data: PickedFields<S> } | { error: string } {
  const data: Record<string, unknown> = {};
  for (const [key, kind] of Object.entries(spec)) {
    const value = body[key];
    if (value === undefined) continue;
    if (value === null) {
      data[key] = null;
      continue;
    }
    const ok =
      kind === "string"
        ? typeof value === "string"
        : typeof value === "number" &&
          Number.isFinite(value) &&
          (kind !== "int" || (Number.isInteger(value) && value >= 0));
    if (!ok) return { error: `${key} must be ${kind === "int" ? "a non-negative integer" : `a ${kind}`}` };
    data[key] = value;
  }
  return { data: data as PickedFields<S> };
}
