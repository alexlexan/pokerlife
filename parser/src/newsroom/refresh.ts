// parser/src/newsroom/refresh.ts — when each player's Hendon Mob summary was last refreshed (data-desk step 5 budget).
// The API has no such field, so the CLI keeps it itself in newsroom:hm-refreshed ({slug: ISO | {at: ISO, failed: true}}),
// stamped automatically by every successful `players update|upsert` that carries the Hendon Mob summary, and by
// `players refresh-failed <slug>` when the profile would not open (so that player stops holding a slot of the budget);
// agents cannot write it directly.
/* eslint-disable @typescript-eslint/no-explicit-any */

export const HM_REFRESH_KEY = "newsroom:hm-refreshed";
/** Default number of players data-desk refreshes per run. */
export const HM_REFRESH_LIMIT = 15;
const SUMMARY_FIELDS = ["totalLive", "bestCash", "hmAllTimeRank", "hmCountryRank", "gpiRank"];

export interface IndexPlayer { slug: string; nameEn: string; hendonmobId: string | null; isActive: boolean }
/** Last refresh attempt of a player: an ISO time (success) or a failed attempt. */
export type Stamp = string | { at: string; failed: true };
export type RefreshedMap = Record<string, Stamp>;
/** refreshedAt: the last attempt; lastFailed only when that attempt failed. */
export interface QueueItem { slug: string; nameEn: string; hendonmobId: string | null; isActive: boolean; refreshedAt: string | null; lastFailed?: true }

const validTime = (t: unknown): t is string => typeof t === "string" && !Number.isNaN(Date.parse(t));
const stampTime = (s: Stamp | undefined): string | null => (s === undefined ? null : typeof s === "string" ? s : s.at);

export function isHmRefresh(cmd: string, body: unknown): boolean {
  if (cmd !== "players update" && cmd !== "players upsert") return false;
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  return SUMMARY_FIELDS.some((k) => k in (body as Record<string, unknown>));
}

export function parseRefreshed(raw: string | null): RefreshedMap {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const out: RefreshedMap = {};
    for (const [k, t] of Object.entries(v as Record<string, unknown>)) {
      if (validTime(t)) out[k] = t;
      else if (t && typeof t === "object" && (t as { failed?: unknown }).failed === true && validTime((t as { at?: unknown }).at)) {
        out[k] = { at: (t as { at: string }).at, failed: true };
      }
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Stamps `slug` (a successful refresh, or a failed attempt with `failed`: both move the player to the back of the
 * queue); when the index is known, slugs that left it (merged/deleted players) are dropped so the map stays small.
 */
export function markRefreshed(
  map: RefreshedMap,
  slug: string,
  now: Date,
  indexSlugs?: string[],
  opts: { failed?: boolean } = {},
): RefreshedMap {
  const keep = indexSlugs ? new Set([...indexSlugs, slug]) : undefined;
  const out: RefreshedMap = {};
  for (const [k, v] of Object.entries(map)) if (!keep || keep.has(k)) out[k] = v;
  out[slug] = opts.failed ? { at: now.toISOString(), failed: true } : now.toISOString();
  return out;
}

/** Players with a Hendon Mob id (active only unless includeInactive): never tried first, then the longest ago. */
export function refreshQueue(index: IndexPlayer[], refreshed: RefreshedMap, opts: { limit: number; includeInactive?: boolean }): QueueItem[] {
  return index
    .filter((p) => p.hendonmobId && (opts.includeInactive || p.isActive))
    .map((p): QueueItem => {
      const stamp = refreshed[p.slug];
      return {
        slug: p.slug, nameEn: p.nameEn, hendonmobId: p.hendonmobId, isActive: p.isActive, refreshedAt: stampTime(stamp),
        ...(stamp && typeof stamp === "object" ? { lastFailed: true as const } : {}),
      };
    })
    .sort((a, b) => (a.refreshedAt ?? "").localeCompare(b.refreshedAt ?? "") || a.slug.localeCompare(b.slug))
    .slice(0, opts.limit);
}
