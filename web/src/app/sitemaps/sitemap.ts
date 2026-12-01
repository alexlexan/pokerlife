import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { absoluteUrl, type Locale } from "@/lib/seo";
import { SITEMAP_CHUNK, chunkIndex, sitemapFetch, sitemapIds, type SitemapPost } from "@/lib/sitemap";

// Chunks are rebuilt at most once an hour; fresh posts are also in /news-sitemap.xml.
export const revalidate = 3600;

interface SitemapFestival {
  slug: string;
  coverUrl?: string | null;
}
interface SitemapPlayer {
  slug: string;
  photoUrl: string | null;
}

const get = <T,>(path: string) => sitemapFetch<T>(path, revalidate);

/**
 * /sitemaps/sitemap/pages.xml (home, sections, festivals, players) and /sitemaps/sitemap/posts-<k>.xml
 * (5000 posts each). Next writes no index for generateSitemaps and claims /sitemap.xml for an
 * app/sitemap.ts, hence this folder; the index is app/sitemap.xml/route.ts.
 */
export async function generateSitemaps() {
  return sitemapIds(await chunkIndex()).map((id) => ({ id }));
}

/** One entry per URL, each listing every language version (hreflang in the sitemap). */
function entry(path: string, locales: readonly Locale[], extra: Partial<MetadataRoute.Sitemap[number]> = {}) {
  const languages = Object.fromEntries(locales.map((l) => [l, absoluteUrl(path, l)]));
  return locales.map((locale) => ({
    url: absoluteUrl(path, locale),
    ...(locales.length > 1 ? { alternates: { languages } } : {}),
    ...extra,
  }));
}

async function pages(): Promise<MetadataRoute.Sitemap> {
  const locales = routing.locales;
  const [players, festivals] = await Promise.all([
    get<SitemapPlayer[]>("/players"),
    get<SitemapFestival[]>("/festivals"),
  ]);
  return [
    ...entry("/", locales, { changeFrequency: "hourly", priority: 1 }),
    ...entry("/players", locales, { changeFrequency: "daily", priority: 0.8 }),
    ...entry("/events", locales, { changeFrequency: "daily", priority: 0.8 }),
    ...(festivals ?? []).flatMap((f) =>
      entry(`/events/${f.slug}`, locales, {
        changeFrequency: "daily",
        priority: 0.7,
        ...(f.coverUrl ? { images: [f.coverUrl] } : {}),
      }),
    ),
    ...entry("/streams", locales, { changeFrequency: "hourly", priority: 0.6 }),
    ...(players ?? []).flatMap((p) =>
      entry(`/players/${p.slug}`, locales, {
        changeFrequency: "weekly",
        priority: 0.7,
        ...(p.photoUrl ? { images: [p.photoUrl] } : {}),
      }),
    ),
  ];
}

async function posts(chunk: number): Promise<MetadataRoute.Sitemap> {
  // The index call is the one generateSitemaps just made (same URL → Next's data cache).
  const start = (await chunkIndex())?.[chunk];
  if (chunk > 0 && !start) return [];
  const cursor = start?.cursor ? `&cursor=${encodeURIComponent(start.cursor)}` : "";
  const rows = (await get<SitemapPost[]>(`/posts/sitemap?limit=${SITEMAP_CHUNK}${cursor}`)) ?? [];
  // Untranslated posts exist only in Russian (the /en copy canonicalises to it).
  return rows.flatMap((p) =>
    entry(`/posts/${p.slug}`, p.hasEn ? routing.locales : ["ru"], {
      lastModified: p.updatedAt,
      changeFrequency: "monthly",
      priority: 0.6,
      ...(p.image ? { images: [p.image] } : {}),
    }),
  );
}

export default async function sitemap({ id }: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const which = await id;
  if (which === "pages") return pages();
  return posts(Number(which.replace("posts-", "")) || 0);
}
