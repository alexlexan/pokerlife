import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { absoluteUrl, type Locale } from "@/lib/seo";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const PAGE = 50;
const MAX_POSTS = 5000;

// Rebuilt at most once an hour; new posts are also found through the feed.
export const revalidate = 3600;

interface SitemapPost {
  id: string;
  slug: string;
  createdAt: string;
  textEn?: string | null;
  mediaUrls: string[];
}
interface SitemapFestival {
  slug: string;
  coverUrl?: string | null;
}
interface SitemapPlayer {
  slug: string;
  photoUrl: string | null;
}

async function get<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}${path}`, { next: { revalidate } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

async function allPosts(): Promise<SitemapPost[]> {
  const posts: SitemapPost[] = [];
  let cursor: string | undefined;
  while (posts.length < MAX_POSTS) {
    const page = await get<SitemapPost[]>(`/posts?limit=${PAGE}${cursor ? `&cursor=${cursor}` : ""}`);
    if (!page?.length) break;
    posts.push(...page);
    if (page.length < PAGE) break;
    cursor = page[page.length - 1].id;
  }
  return posts;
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

const isImage = (u: string) => !/\.(mp4|webm|mov|m4v)(\?|$)/i.test(u);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const locales = routing.locales;
  const [players, posts, festivals] = await Promise.all([
    get<SitemapPlayer[]>("/players"),
    allPosts(),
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
    // Untranslated posts exist only in Russian (the /en copy canonicalises to it).
    ...posts.flatMap((p) => {
      const images = p.mediaUrls.filter(isImage).slice(0, 5);
      return entry(`/posts/${p.slug}`, p.textEn ? locales : ["ru"], {
        lastModified: p.createdAt,
        changeFrequency: "monthly",
        priority: 0.6,
        ...(images.length ? { images } : {}),
      });
    }),
  ];
}
