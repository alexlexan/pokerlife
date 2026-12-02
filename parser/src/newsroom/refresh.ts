// parser/src/newsroom/refresh.ts — when each player's Hendon Mob summary was last refreshed (data-desk step 5 budget).
// The API has no such field, so the CLI keeps it itself in newsroom:hm-refreshed ({slug: ISO}), stamped automatically
// by every successful `players update|upsert` that carries the Hendon Mob summary; agents cannot write it directly.
/* eslint-disable @typescript-eslint/no-explicit-any */

export const HM_REFRESH_KEY = "newsroom:hm-refreshed";
/** Default number of players data-desk refreshes per run. */
export const HM_REFRESH_LIMIT = 15;
const SUMMARY_FIELDS = ["totalLive", "bestCash", "hmAllTimeRank", "hmCountryRank", "gpiRank"];

export interface IndexPlayer { slug: string; nameEn: string; hendonmobId: string | null; isActive: boolean }
export interface QueueItem { slug: string; nameEn: string; hendonmobId: string | null; isActive: boolean; refreshedAt: string | null }

export function isHmRefresh(cmd: string, body: unknown): boolean {
  if (cmd !== "players update" && cmd !== "players upsert") return false;
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  return SUMMARY_FIELDS.some((k) => k in (body as Record<string, unknown>));
}

export function parseRefreshed(raw: string | null): Record<string, string> {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter(([, t]) => typeof t === "string" && !Number.isNaN(Date.parse(t as string)))) as Record<string, string>;
  } catch {
    return {};
  }
}

/** Stamps `slug`; when the index is known, slugs that left it (merged/deleted players) are dropped so the map stays small. */
export function markRefreshed(map: Record<string, string>, slug: string, now: Date, indexSlugs?: string[]): Record<string, string> {
  const keep = indexSlugs ? new Set([...indexSlugs, slug]) : undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(map)) if (!keep || keep.has(k)) out[k] = v;
  out[slug] = now.toISOString();
  return out;
}

/** Players with a Hendon Mob id (active only unless includeInactive): never refreshed first, then the longest ago. */
export function refreshQueue(index: IndexPlayer[], refreshed: Record<string, string>, opts: { limit: number; includeInactive?: boolean }): QueueItem[] {
  return index
    .filter((p) => p.hendonmobId && (opts.includeInactive || p.isActive))
    .map((p) => ({ slug: p.slug, nameEn: p.nameEn, hendonmobId: p.hendonmobId, isActive: p.isActive, refreshedAt: refreshed[p.slug] ?? null }))
    .sort((a, b) => (a.refreshedAt ?? "").localeCompare(b.refreshedAt ?? "") || a.slug.localeCompare(b.slug))
    .slice(0, opts.limit);
}
