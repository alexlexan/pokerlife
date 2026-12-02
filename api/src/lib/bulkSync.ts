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

/** 400 reason when one payload names the same event twice (same slug or same externalId); null = fine. */
export function duplicateEventError(incoming: { slug: string; externalId?: string | null }[]): string | null {
  const slugs = new Set<string>();
  const externals = new Set<string>();
  for (const e of incoming) {
    if (slugs.has(e.slug)) return `duplicate event slug ${e.slug} in one payload`;
    slugs.add(e.slug);
    if (e.externalId) {
      if (externals.has(e.externalId)) return `duplicate event externalId ${e.externalId} in one payload`;
      externals.add(e.externalId);
    }
  }
  return null;
}

/**
 * 400 reason when matching would overwrite an identity: an event matched by slug whose stored externalId
 * is a different non-null one (a different source event), or two incoming events resolving to one stored row.
 */
export function matchConflictError<R extends { id: string; slug: string; externalId: string | null }>(
  incoming: { slug: string; externalId?: string | null }[],
  matched: (R | null)[],
): string | null {
  const seen = new Map<string, string>();
  for (let i = 0; i < incoming.length; i++) {
    const row = matched[i];
    if (!row) continue;
    const ext = incoming[i].externalId;
    if (ext && row.externalId && row.externalId !== ext) {
      return `event ${row.slug} already has externalId ${row.externalId} (got ${ext})`;
    }
    const other = seen.get(row.id);
    if (other !== undefined) return `events ${other} and ${incoming[i].slug} both match stored event ${row.slug}`;
    seen.set(row.id, incoming[i].slug);
  }
  return null;
}
