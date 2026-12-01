import { apiBase } from "@/lib/api-url";
import { routing } from "@/i18n/routing";
import { SITE_NAME, SITE_URL, absoluteUrl, type Locale } from "@/lib/seo";

/**
 * Posts per sitemap chunk; the API's `/posts/sitemap?index=1` must use the same size (both read the
 * `SITEMAP_CHUNK` env at runtime, default 5000 — a tiny value is handy to test chunking).
 */
export const SITEMAP_CHUNK = Math.max(1, Math.min(Number(process.env.SITEMAP_CHUNK) || 5000, 5000));

/** Google News reads at most 1000 `<url>`s per news sitemap. */
export const NEWS_MAX_URLS = 1000;

/** A row of `GET /posts/sitemap` (`title`/`titleEn` only in the `since` = news variant). */
export interface SitemapPost {
  slug: string;
  createdAt: string;
  updatedAt: string;
  hasEn: boolean;
  image: string | null;
  title?: string | null;
  titleEn?: string | null;
}

/** A row of `GET /posts/sitemap?index=1`: where chunk k starts (exclusive id cursor) and its newest edit. */
export interface SitemapChunk {
  cursor: string | null;
  lastModified: string;
}

/** Server-side GET through Next's data cache; null when the API is down or answers non-2xx. */
export async function sitemapFetch<T>(path: string, revalidate: number): Promise<T | null> {
  try {
    const res = await fetch(`${apiBase()}${path}`, { next: { revalidate } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Chunk table of all published posts; cached for an hour (the sitemap chunks and the index share it). */
export const chunkIndex = () => sitemapFetch<SitemapChunk[]>("/posts/sitemap?index=1", 3600);

const XML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
export const xmlEscape = (s: string) => s.replace(/[&<>"']/g, (c) => XML_ESCAPES[c]);

/** `<sitemapindex>` over absolute sitemap URLs. */
export function sitemapIndexXml(entries: { url: string; lastModified?: string }[]): string {
  const items = entries
    .map(
      (e) =>
        `<sitemap><loc>${xmlEscape(e.url)}</loc>${e.lastModified ? `<lastmod>${xmlEscape(e.lastModified)}</lastmod>` : ""}</sitemap>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</sitemapindex>\n`;
}

/**
 * Google News sitemap: one `<url>` per post and language that has a title in it
 * (Russian always is the original; English only for translated posts), at most NEWS_MAX_URLS.
 */
export function newsSitemapXml(posts: SitemapPost[]): string {
  const urls = posts
    .flatMap((p) => {
      const langs: [Locale, string | null | undefined][] = [["ru", p.title]];
      if (p.hasEn) langs.push(["en", p.titleEn]);
      return langs
        .filter(([, title]) => title?.trim())
        .map(
          ([locale, title]) =>
            `<url><loc>${xmlEscape(absoluteUrl(`/posts/${p.slug}`, locale))}</loc><news:news><news:publication><news:name>${xmlEscape(SITE_NAME)}</news:name><news:language>${locale}</news:language></news:publication><news:publication_date>${xmlEscape(p.createdAt)}</news:publication_date><news:title>${xmlEscape(title!.trim())}</news:title></news:news></url>`,
        );
    })
    // posts come newest first; the cap counts URLs, i.e. after the languages are expanded
    .slice(0, NEWS_MAX_URLS);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

/** Absolute URL of the non-post sitemap (app/sitemaps/pages.xml/route.ts). */
export const pagesSitemapUrl = () => `${SITE_URL}/sitemaps/pages.xml`;
/** Absolute URL of post chunk k (app/sitemaps/posts/[chunk]/route.ts). */
export const postsSitemapUrl = (k: number) => `${SITE_URL}/sitemaps/posts/${k}.xml`;

/** The index: the pages sitemap, then one entry per post chunk (at least one, even with no posts). */
export function sitemapIndexEntries(chunks: SitemapChunk[] | null): { url: string; lastModified?: string }[] {
  const n = Math.max(chunks?.length ?? 0, 1);
  return [
    { url: pagesSitemapUrl() },
    ...Array.from({ length: n }, (_, k) => ({ url: postsSitemapUrl(k), lastModified: chunks?.[k]?.lastModified })),
  ];
}

/** `[chunk]` route param → chunk number: "3" or "3.xml"; null for anything else. */
export function parseChunkParam(raw: string): number | null {
  const m = /^(\d{1,6})(?:\.xml)?$/.exec(raw);
  return m ? Number(m[1]) : null;
}

export interface UrlEntry {
  url: string;
  lastModified?: string;
  changeFrequency?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: number;
  /** hreflang → absolute URL (written only with 2+ languages) */
  alternates?: Record<string, string>;
  images?: string[];
}

/** One entry per URL, each listing every language version (hreflang in the sitemap). */
export function localizedEntries(
  path: string,
  locales: readonly Locale[] = routing.locales,
  extra: Omit<UrlEntry, "url" | "alternates"> = {},
): UrlEntry[] {
  const alternates = Object.fromEntries(locales.map((l) => [l, absoluteUrl(path, l)]));
  return locales.map((locale) => ({
    url: absoluteUrl(path, locale),
    ...(locales.length > 1 ? { alternates } : {}),
    ...extra,
  }));
}

/** `<urlset>` with hreflang alternates (xhtml:link) and images (image:image). */
export function urlsetXml(entries: UrlEntry[]): string {
  const items = entries.map((e) => {
    const parts = [`<loc>${xmlEscape(e.url)}</loc>`];
    for (const [lang, href] of Object.entries(e.alternates ?? {})) {
      parts.push(`<xhtml:link rel="alternate" hreflang="${xmlEscape(lang)}" href="${xmlEscape(href)}" />`);
    }
    if (e.lastModified) parts.push(`<lastmod>${xmlEscape(e.lastModified)}</lastmod>`);
    if (e.changeFrequency) parts.push(`<changefreq>${e.changeFrequency}</changefreq>`);
    if (e.priority !== undefined) parts.push(`<priority>${e.priority}</priority>`);
    for (const img of e.images ?? []) parts.push(`<image:image><image:loc>${xmlEscape(img)}</image:loc></image:image>`);
    return `<url>${parts.join("")}</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${items.join("\n")}\n</urlset>\n`;
}

/** XML response with the content type crawlers expect. */
export const xmlResponse = (xml: string, status = 200) =>
  new Response(xml, { status, headers: { "Content-Type": "application/xml; charset=utf-8" } });
