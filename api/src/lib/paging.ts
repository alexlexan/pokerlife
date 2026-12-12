/** ?limit= parsed safely: default when missing/junk, clamped to [1, max]. */
export function parseLimit(raw: unknown, def: number, max: number): number {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const n = typeof v === "string" ? parseInt(v, 10) : NaN;
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(1, n));
}

/** ?cursor= (a row id): the first non-empty string, else undefined. */
export function parseCursor(raw: unknown): string | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return typeof v === "string" && v ? v : undefined;
}

/** A query value when it is exactly one of `values` (e.g. an enum), else undefined. */
export function oneOf<T extends string>(raw: unknown, values: readonly T[]): T | undefined {
  return typeof raw === "string" && (values as readonly string[]).includes(raw) ? (raw as T) : undefined;
}

/**
 * Keyset condition «rows after the cursor row» for `ORDER BY <field> DESC NULLS LAST, id <idDir>`.
 * Prisma's own `cursor` cannot be used over a nullable sort column: its SQL adds `OR <cursor value> IS NULL`,
 * which matches every row once the cursor row's value is NULL — the next page starts from the top again
 * (players without a Hendon Mob total, results without a date).
 */
export function afterDescNullsLast<V extends number | Date>(
  field: string,
  value: V | null,
  id: string,
  idDir: "asc" | "desc",
): Record<string, unknown> {
  const idAfter = { id: idDir === "asc" ? { gt: id } : { lt: id } };
  if (value === null) return { [field]: null, ...idAfter };
  return { OR: [{ [field]: { lt: value } }, { [field]: value, ...idAfter }, { [field]: null }] };
}
