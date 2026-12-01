/** Helpers for agent bulk writes: resolve rows once, then write only what changed (unit-tested in bulkSync.test.ts). */

const same = (a: unknown, b: unknown): boolean => {
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : false;
  }
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => same(v, b[i]));
  return a === b;
};

/** Fields of `data` that differ from `row` (undefined = not sent, skipped). Empty object = nothing to write. */
export function changedFields(data: Record<string, unknown>, row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue;
    if (!same(v, row[k] ?? null)) out[k] = v;
  }
  return out;
}

/** For each incoming event, the stored row it updates: by externalId first, then by slug; null = new event. */
export function matchEvents<R extends { slug: string; externalId: string | null }>(
  incoming: { slug: string; externalId?: string | null }[],
  rows: R[],
): (R | null)[] {
  const byExternal = new Map(rows.filter((r) => r.externalId).map((r) => [r.externalId!, r]));
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  return incoming.map((e) => (e.externalId ? byExternal.get(e.externalId) : undefined) ?? bySlug.get(e.slug) ?? null);
}
