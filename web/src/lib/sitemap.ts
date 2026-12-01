import { apiBase } from "@/lib/api-url";
import { SITE_NAME, SITE_URL, absoluteUrl, type Locale } from "@/lib/seo";

/** Posts per sitemap chunk; the API pages its `/posts/sitemap` with the same size. */
export const SITEMAP_CHUNK = 5000;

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
 * (Russian always is the original; English only for translated posts).
 */
export function newsSitemapXml(posts: SitemapPost[]): string {
  const urls = posts.flatMap((p) => {
    const langs: [Locale, string | null | undefined][] = [["ru", p.title]];
    if (p.hasEn) langs.push(["en", p.titleEn]);
    return langs
      .filter(([, title]) => title?.trim())
      .map(
        ([locale, title]) =>
          `<url><loc>${xmlEscape(absoluteUrl(`/posts/${p.slug}`, locale))}</loc><news:news><news:publication><news:name>${xmlEscape(SITE_NAME)}</news:name><news:language>${locale}</news:language></news:publication><news:publication_date>${xmlEscape(p.createdAt)}</news:publication_date><news:title>${xmlEscape(title!.trim())}</news:title></news:news></url>`,
      );
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

/** Ids for `generateSitemaps`: the non-post pages, then one chunk per SITEMAP_CHUNK posts (at least one). */
export function sitemapIds(chunks: SitemapChunk[] | null): string[] {
  return ["pages", ...Array.from({ length: Math.max(chunks?.length ?? 0, 1) }, (_, i) => `posts-${i}`)];
}

/** Absolute URL of a generated sitemap (`app/sitemaps/sitemap.ts` + generateSitemaps → /sitemaps/sitemap/<id>.xml). */
export const sitemapUrl = (id: string) => `${SITE_URL}/sitemaps/sitemap/${id}.xml`;
