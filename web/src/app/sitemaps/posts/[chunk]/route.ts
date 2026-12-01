import { routing } from "@/i18n/routing";
import {
  SITEMAP_CHUNK,
  chunkIndex,
  localizedEntries,
  parseChunkParam,
  sitemapFetch,
  urlsetXml,
  xmlResponse,
  type SitemapPost,
} from "@/lib/sitemap";

// /sitemaps/posts/<k>.xml — SITEMAP_CHUNK posts each, by id. A route handler (not generateSitemaps,
// whose ids are fixed at build time) so a chunk that appears between deploys is served, not a 404.
// Rendered on first request, then rebuilt at most once an hour; fresh posts are also in /news-sitemap.xml.
export const revalidate = 3600;

// No chunks at build time: each is rendered on first request, then cached (ISR).
export function generateStaticParams() {
  return [];
}

export async function GET(_req: Request, { params }: { params: Promise<{ chunk: string }> }) {
  const k = parseChunkParam((await params).chunk);
  if (k === null) return xmlResponse("", 404);
  // The index call is the one /sitemap.xml makes too (same URL → Next's data cache).
  const chunks = await chunkIndex();
  const start = chunks?.[k];
  // Chunk 0 always exists (maybe empty); a later one only while the index lists it.
  if (k > 0 && !start) return xmlResponse("", 404);
  const cursor = start?.cursor ? `&cursor=${encodeURIComponent(start.cursor)}` : "";
  const rows = (await sitemapFetch<SitemapPost[]>(`/posts/sitemap?limit=${SITEMAP_CHUNK}${cursor}`, revalidate)) ?? [];
  // Untranslated posts exist only in Russian (the /en copy canonicalises to it).
  const entries = rows.flatMap((p) =>
    localizedEntries(`/posts/${p.slug}`, p.hasEn ? routing.locales : ["ru"], {
      lastModified: p.updatedAt,
      changeFrequency: "monthly",
      priority: 0.6,
      ...(p.image ? { images: [p.image] } : {}),
    }),
  );
  return xmlResponse(urlsetXml(entries));
}
