import type { MetadataRoute } from "next";
import { GLOSSARY, GLOSSARY_UPDATED } from "@/content/learn/glossary";
import { PAGE_SLUGS, loadPage } from "@/content/learn/registry";
import { STRATEGY_SLUGS } from "@/content/learn/strategy/list";
import { loadStrategyRaw } from "@/content/learn/strategy/registry";
import { QUIZ_GAMES } from "@/lib/learn/quiz-games";
import { TOOL_PATH, TOOLS } from "@/lib/learn/tools/term-tools";
import { apiBase } from "@/lib/api-url";
import { routing } from "@/i18n/routing";
import { SITE_NAME, SITE_URL, absoluteUrl, type Locale } from "@/lib/seo";
import type {
  NewsSitemapPost,
  SitemapChunk,
  SitemapFestival,
  SitemapLearnVideo,
  SitemapPlayer,
  SitemapPost,
  SitemapStream,
} from "@/types/contracts";

/**
 * Rows of the lean sitemap endpoints (contracts in api/src/contracts/sitemap.ts): `GET /posts/sitemap` (a chunk;
 * `NewsSitemapPost` with `?since`, `SitemapChunk` with `?index=1`) and `GET /players|festivals|streams/sitemap`.
 */
export type { NewsSitemapPost, SitemapChunk, SitemapFestival, SitemapLearnVideo, SitemapPlayer, SitemapPost, SitemapStream };

/**
 * Posts per sitemap chunk; the API's `/posts/sitemap?index=1` must use the same size (both read the
 * `SITEMAP_CHUNK` env at runtime, default 5000 — a tiny value is handy to test chunking).
 */
export const SITEMAP_CHUNK = Math.max(1, Math.min(Number(process.env.SITEMAP_CHUNK) || 5000, 5000));

/** Google News reads at most 1000 `<url>`s per news sitemap. */
export const NEWS_MAX_URLS = 1000;

/** Server-side GET through Next's data cache; null when the API is down or answers non-2xx. */
export async function sitemapFetch<T>(path: string, revalidate: number): Promise<T | null> {
  try {
    const res = await fetch(`${apiBase()}${path}`, { next: { revalidate } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/**
 * Like sitemapFetch, but an unreachable API is an error, not an empty list: the sitemap route answers 500 and the
 * crawler retries later, instead of being told the site has no pages. The response itself is still data-cached.
 */
export async function sitemapFetchOrThrow<T>(path: string, revalidate: number): Promise<T> {
  const data = await sitemapFetch<T>(path, revalidate);
  if (data === null) throw new Error(`sitemap: API unavailable for ${path}`);
  return data;
}

/** Chunk table of all published posts; cached for an hour (the sitemap chunks and the index share it). */
export const chunkIndex = () => sitemapFetchOrThrow<SitemapChunk[]>("/posts/sitemap?index=1", 3600);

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
export function newsSitemapXml(posts: NewsSitemapPost[]): string {
  const urls = posts
    .flatMap((p) => {
      const langs: [Locale, string | null][] = [["ru", p.title]];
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

/**
 * Post sitemaps declared by app/sitemaps/sitemap.ts. `generateSitemaps` ids are fixed at build time,
 * so the range is fixed too: POST_SITEMAPS × SITEMAP_CHUNK posts (100k at the default 5000). A chunk
 * beyond the data renders an empty `<urlset>`; the index lists only the non-empty ones.
 */
export const POST_SITEMAPS = 20;

/** The `generateSitemaps` ids: `pages`, `learn` (static, no API), then `posts-0` … `posts-19`. */
export const sitemapIds = (): string[] => ["pages", "learn", ...Array.from({ length: POST_SITEMAPS }, (_, k) => `posts-${k}`)];

/** `posts-k` → k (within POST_SITEMAPS); null for anything else. */
export function parsePostsId(id: string): number | null {
  const m = /^posts-(\d{1,2})$/.exec(id);
  const k = m ? Number(m[1]) : null;
  return k !== null && k < POST_SITEMAPS ? k : null;
}

/** Absolute URL of sitemap `id` as Next serves it (`/sitemaps/sitemap/<id>.xml`). */
export const sitemapUrl = (id: string) => `${SITE_URL}/sitemaps/sitemap/${id}.xml`;

/**
 * The index: the pages and learn sitemaps (always, even with the API down: `chunks` null), then one entry per
 * non-empty post chunk (within the fixed range). `learnModified` is the learn sitemap's lastmod.
 */
export function sitemapIndexEntries(chunks: SitemapChunk[] | null, learnModified?: string): { url: string; lastModified?: string }[] {
  const posts = (chunks ?? []).slice(0, POST_SITEMAPS);
  if ((chunks?.length ?? 0) > POST_SITEMAPS) {
    console.error(`sitemap: ${chunks!.length} post chunks but only ${POST_SITEMAPS} sitemap ids — raise POST_SITEMAPS or SITEMAP_CHUNK`);
  }
  return [
    { url: sitemapUrl("pages") },
    { url: sitemapUrl("learn"), ...(learnModified ? { lastModified: learnModified } : {}) },
    ...posts.map((c, k) => ({ url: sitemapUrl(`posts-${k}`), lastModified: c.lastModified })),
  ];
}

type SitemapEntry = MetadataRoute.Sitemap[number];

/**
 * One entry per language version, each listing all of them plus x-default (the default locale), the same set as the
 * page's HTML hreflang (lib/seo.ts `alternates`). Next writes these values into the XML verbatim, so URLs and images
 * are escaped here.
 */
export function localizedEntries(
  path: string,
  locales: readonly Locale[] = routing.locales,
  extra: Omit<SitemapEntry, "url" | "alternates"> = {},
): MetadataRoute.Sitemap {
  const languages: Record<string, string> = Object.fromEntries(locales.map((l) => [l, xmlEscape(absoluteUrl(path, l))]));
  languages["x-default"] = languages[locales.includes(routing.defaultLocale) ? routing.defaultLocale : locales[0]];
  return locales.map((locale) => ({
    url: xmlEscape(absoluteUrl(path, locale)),
    ...(locales.length > 1 ? { alternates: { languages } } : {}),
    ...extra,
    ...(extra.images ? { images: extra.images.map(xmlEscape) } : {}),
  }));
}

/** A post → its sitemap entries; English only when the post is translated (the /en copy canonicalises to RU otherwise). */
export const postEntries = (p: SitemapPost): MetadataRoute.Sitemap =>
  localizedEntries(`/posts/${p.slug}`, p.hasEn ? routing.locales : ["ru"], {
    lastModified: p.updatedAt,
    changeFrequency: "monthly",
    priority: 0.6,
    ...(p.image ? { images: [p.image] } : {}),
  });

/**
 * «Обучение»: the hub, the quizzes (`/learn/quiz` and one page per game), glossary, every learn page (`/learn/<slug>`, games and guides) and every glossary
 * term (`/learn/glossary/<term>`). `updated` maps a page slug to its ISO date (lastmod); the hub takes the latest
 * of them, the glossary and its terms one fixed date (GLOSSARY_UPDATED, never the daily «Термин дня»), the quizzes their own.
 */
export function learnEntries(
  pages: readonly string[],
  terms: readonly string[] = [],
  updated: Record<string, string | undefined> = {},
  glossaryUpdated?: string,
  quizUpdated?: string,
  strategy: readonly { slug: string; updated?: string }[] = [],
): MetadataRoute.Sitemap {
  const dates = Object.values(updated).filter((d): d is string => !!d);
  const latest = dates.length ? dates.reduce((a, b) => (a > b ? a : b)) : undefined;
  const lastmod = (d: string | undefined) => (d ? { lastModified: d } : {});
  return [
    ...localizedEntries("/learn", undefined, { ...lastmod(latest), changeFrequency: "monthly", priority: 0.7 }),
    ...["/learn/quiz", ...QUIZ_GAMES.map((g) => `/learn/quiz/${g}`)].flatMap((path) =>
      localizedEntries(path, undefined, { ...lastmod(quizUpdated), changeFrequency: "monthly", priority: 0.5 }),
    ),
    ...TOOLS.map((tool) => TOOL_PATH[tool]).flatMap((path) =>
      localizedEntries(path, undefined, { lastModified: TOOLS_UPDATED, changeFrequency: "monthly", priority: 0.6 }),
    ),
    ...localizedEntries("/learn/glossary", undefined, { ...lastmod(glossaryUpdated), changeFrequency: "monthly", priority: 0.6 }),
    ...pages.flatMap((s) => localizedEntries(`/learn/${s}`, undefined, { ...lastmod(updated[s]), changeFrequency: "monthly", priority: 0.6 })),
    // the strategy hub 404s without articles, so it is listed only with the first one
    ...(strategy.length
      ? [
          ...localizedEntries("/learn/strategy", undefined, { ...lastmod(strategy.map((s) => s.updated).filter((d): d is string => !!d).sort().pop()), changeFrequency: "monthly", priority: 0.7 }),
          ...strategy.flatMap((s) =>
            localizedEntries(`/learn/strategy/${s.slug}`, undefined, { ...lastmod(s.updated), changeFrequency: "monthly", priority: 0.6 }),
          ),
        ]
      : []),
    ...terms.flatMap((s) =>
      localizedEntries(`/learn/glossary/${s}`, undefined, { ...lastmod(glossaryUpdated), changeFrequency: "yearly", priority: 0.4 }),
    ),
  ];
}

/** Last change of the quiz pages' text (their deals come from the API and are not part of the pages). */
export const QUIZ_UPDATED = "2026-12-14";

/** Last change of the calculators' text (the maths itself is client-side). */
export const TOOLS_UPDATED = "2026-12-14";

const learnUpdated = async () => {
  const pages = await Promise.all(PAGE_SLUGS.map((s) => loadPage("ru", s)));
  return Object.fromEntries(PAGE_SLUGS.map((s, i) => [s, pages[i]?.updated]));
};

/** The learn sitemap from the registry and the glossary: static content, so it never calls the API. */
export async function learnSitemap(): Promise<MetadataRoute.Sitemap> {
  return learnEntries(
    PAGE_SLUGS,
    GLOSSARY.map((t) => t.slug),
    await learnUpdated(),
    GLOSSARY_UPDATED,
    QUIZ_UPDATED,
    await Promise.all(STRATEGY_SLUGS.map(async (s) => ({ slug: s, updated: (await loadStrategyRaw("ru", s))?.updated }))),
  );
}

/** lastmod of the learn sitemap in the index: the latest page, glossary, quiz or tools date. */
export async function learnLastModified(): Promise<string | undefined> {
  const dates = [...Object.values(await learnUpdated()), GLOSSARY_UPDATED, QUIZ_UPDATED, TOOLS_UPDATED].filter((d): d is string => !!d);
  return dates.length ? dates.reduce((a, b) => (a > b ? a : b)) : undefined;
}

/** The API-backed sitemap: home, sections, every festival, player and indexable stream page (learn has its own). */
export function pagesEntries(players: SitemapPlayer[], festivals: SitemapFestival[], streams: SitemapStream[] = []): MetadataRoute.Sitemap {
  return [
    ...localizedEntries("/", undefined, { changeFrequency: "hourly", priority: 1 }),
    ...localizedEntries("/players", undefined, { changeFrequency: "daily", priority: 0.8 }),
    ...localizedEntries("/players/all", undefined, { changeFrequency: "weekly", priority: 0.5 }),
    ...localizedEntries("/events", undefined, { changeFrequency: "daily", priority: 0.8 }),
    ...festivals.flatMap((f) =>
      localizedEntries(`/events/${f.slug}`, undefined, {
        lastModified: f.updatedAt,
        changeFrequency: "daily",
        priority: 0.7,
        ...(f.coverUrl ? { images: [f.coverUrl] } : {}),
      }),
    ),
    ...localizedEntries("/streams", undefined, { changeFrequency: "hourly", priority: 0.6 }),
    ...localizedEntries("/partners", undefined, { changeFrequency: "monthly", priority: 0.3 }),
    ...localizedEntries("/shop", undefined, { changeFrequency: "daily", priority: 0.4 }),
    ...localizedEntries("/shop/profile", undefined, { changeFrequency: "weekly", priority: 0.3 }),
    ...localizedEntries("/achievements", undefined, { changeFrequency: "weekly", priority: 0.3 }),
    // no lastmod: a stream page changes with every broadcast, not with an edit
    ...streams.flatMap((s) => localizedEntries(`/streams/${s.slug}`, undefined, { changeFrequency: "daily", priority: 0.4 })),
    ...players.flatMap((p) =>
      localizedEntries(`/players/${p.slug}`, undefined, {
        lastModified: p.updatedAt,
        changeFrequency: "weekly",
        priority: 0.7,
        ...(p.photoUrl ? { images: [p.photoUrl] } : {}),
      }),
    ),
  ];
}

/** Teaching videos and their list, each only in the languages it exists in. */
export function learnVideoEntries(videos: SitemapLearnVideo[]): MetadataRoute.Sitemap {
  const langsOf = (rows: SitemapLearnVideo[]) => routing.locales.filter((l) => rows.some((r) => r.lang === l));
  if (videos.length === 0) return [];
  const slugs = [...new Set(videos.map((v) => v.slug))];
  return [
    ...localizedEntries("/learn/videos", langsOf(videos), { changeFrequency: "weekly", priority: 0.7 }),
    ...slugs.flatMap((slug) => {
      const rows = videos.filter((v) => v.slug === slug);
      return localizedEntries(`/learn/videos/${slug}`, langsOf(rows), {
        lastModified: rows.map((r) => r.updatedAt).sort().at(-1), changeFrequency: "monthly", priority: 0.7, images: [rows[0].posterUrl],
      });
    }),
  ];
}

/** XML response with the content type crawlers expect. */
export const xmlResponse = (xml: string, status = 200) =>
  new Response(xml, { status, headers: { "Content-Type": "application/xml; charset=utf-8" } });
