import { localizedEntries, sitemapFetch, urlsetXml, xmlResponse } from "@/lib/sitemap";

// /sitemaps/pages.xml — home, sections, every festival and player. Rebuilt at most once an hour.
export const revalidate = 3600;

/** Rows of the lean `GET /players/sitemap` and `GET /festivals/sitemap` (all slugs, not a page). */
interface SitemapPlayer {
  slug: string;
  updatedAt: string;
  photoUrl: string | null;
}
interface SitemapFestival {
  slug: string;
  updatedAt: string;
  coverUrl: string | null;
}

export async function GET() {
  const [players, festivals] = await Promise.all([
    sitemapFetch<SitemapPlayer[]>("/players/sitemap", revalidate),
    sitemapFetch<SitemapFestival[]>("/festivals/sitemap", revalidate),
  ]);
  const entries = [
    ...localizedEntries("/", undefined, { changeFrequency: "hourly", priority: 1 }),
    ...localizedEntries("/players", undefined, { changeFrequency: "daily", priority: 0.8 }),
    ...localizedEntries("/events", undefined, { changeFrequency: "daily", priority: 0.8 }),
    ...(festivals ?? []).flatMap((f) =>
      localizedEntries(`/events/${f.slug}`, undefined, {
        lastModified: f.updatedAt,
        changeFrequency: "daily",
        priority: 0.7,
        ...(f.coverUrl ? { images: [f.coverUrl] } : {}),
      }),
    ),
    ...localizedEntries("/streams", undefined, { changeFrequency: "hourly", priority: 0.6 }),
    ...(players ?? []).flatMap((p) =>
      localizedEntries(`/players/${p.slug}`, undefined, {
        lastModified: p.updatedAt,
        changeFrequency: "weekly",
        priority: 0.7,
        ...(p.photoUrl ? { images: [p.photoUrl] } : {}),
      }),
    ),
  ];
  return xmlResponse(urlsetXml(entries));
}
