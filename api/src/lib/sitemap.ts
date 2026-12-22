/** Lean post rows for the web sitemaps: no text, no relations. */
import { isVideoUrl } from "./mediaHosts";

/** Posts per sitemap chunk; the web reads the same `SITEMAP_CHUNK` env (default 5000, a tiny one tests chunking). */
export const SITEMAP_CHUNK = Math.max(1, Math.min(Number(process.env.SITEMAP_CHUNK) || 5000, 5000));
/** Max rows of the lean players/festivals sitemap lists (one sitemap file holds 50k URLs). */
export const SITEMAP_SLUGS_MAX = 50_000;
/** Shared caches may keep the lean sitemap lists for 5 minutes. */
export const SITEMAP_CACHE_CONTROL = "public, s-maxage=300";
/** Google News reads at most 1000 URLs per news sitemap. */
export const NEWS_MAX = 1000;
const NEWS_WINDOW_MS = 48 * 3600 * 1000;

const isVideo = isVideoUrl;

/** A TG post shorter than this (Russian original, trimmed) and without a video is too thin for search. */
export const THIN_TEXT = 200;

/**
 * Thin social post: a short TG caption with no video. Its page stays open but carries `noindex`
 * and it is left out of the sitemaps — Google crawls such pages and refuses to index them
 * («Crawled — currently not indexed»), which drags the whole site down. Video posts stay: Google indexes them as video pages.
 */
export function isThinPost(p: { origin: string; text: string | null; mediaUrls: string[] }): boolean {
  return p.origin === "TG" && (p.text?.trim().length ?? 0) < THIN_TEXT && !p.mediaUrls.some(isVideo);
}

export const sitemapSelect = {
  id: true,
  slug: true,
  createdAt: true,
  updatedAt: true,
  textEn: true,
  mediaUrls: true,
  // read only to drop thin posts (isThinPost); never sent
  origin: true,
  text: true,
} as const;

export const newsSelect = { ...sitemapSelect, title: true, titleEn: true } as const;

interface Row {
  slug: string;
  createdAt: Date;
  updatedAt: Date;
  textEn: string | null;
  mediaUrls: string[];
  title?: string | null;
  titleEn?: string | null;
}

export function toSitemapItem(p: Row) {
  return {
    slug: p.slug,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    hasEn: !!p.textEn?.trim(),
    image: p.mediaUrls.find((u) => !isVideo(u)) ?? null,
    ...("title" in p ? { title: p.title ?? null, titleEn: p.titleEn ?? null } : {}),
  };
}

export function parseLimit(raw: unknown, max = SITEMAP_CHUNK): number {
  const n = parseInt(String(raw ?? ""), 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : max;
}

/** `since` for the news sitemap, clamped to the last 48 h; null when absent or invalid. */
export function parseSince(raw: unknown, now = Date.now()): Date | null {
  if (typeof raw !== "string" || !raw) return null;
  const t = Date.parse(raw);
  if (Number.isNaN(t)) return null;
  return new Date(Math.max(t, now - NEWS_WINDOW_MS));
}

/**
 * Chunk table from per-chunk aggregates (chunk number, its last id, newest updatedAt):
 * chunk k is fetched with `cursor` = the last id of chunk k-1 (exclusive), the first with none.
 */
export function chunkIndex(rows: { chunk: number; lastId: string; lastModified: Date }[]) {
  const sorted = [...rows].sort((a, b) => a.chunk - b.chunk);
  return sorted.map((r, i) => ({
    cursor: i === 0 ? null : sorted[i - 1].lastId,
    lastModified: r.lastModified.toISOString(),
  }));
}
