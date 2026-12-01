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
