/** Pure aggregation helpers for API responses (unit-tested in aggregates.test.ts). */

export function startOfMonthUTC(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export function sumPrizesByPlayer(rows: { playerId: string; prize: number | null }[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const r of rows) totals.set(r.playerId, (totals.get(r.playerId) ?? 0) + (r.prize ?? 0));
  return totals;
}

export function festivalTotals(events: { prizePool: number | null; entries: number | null }[]): {
  prizePool: number | null;
  entries: number | null;
} {
  const sum = (values: (number | null)[]) => {
    const known = values.filter((v): v is number => v != null);
    return known.length ? known.reduce((a, b) => a + b, 0) : null;
  };
  return { prizePool: sum(events.map((e) => e.prizePool)), entries: sum(events.map((e) => e.entries)) };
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
