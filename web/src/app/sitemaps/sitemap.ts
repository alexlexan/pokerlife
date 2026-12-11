import type { MetadataRoute } from "next";
import { connection } from "next/server";
import {
  SITEMAP_CHUNK,
  chunkIndex,
  learnSitemap,
  pagesEntries,
  parsePostsId,
  postEntries,
  sitemapFetchOrThrow,
  sitemapIds,
  type SitemapFestival,
  type SitemapPlayer,
  type SitemapPost,
  type SitemapStream,
} from "@/lib/sitemap";

// /sitemaps/sitemap/<id>.xml — `pages`, `learn` (static content, no API) and a fixed range `posts-0` … `posts-19` (ids are fixed at build
// time; a chunk beyond the data is an empty urlset). Listed by /sitemap.xml.
// `learn` is prerendered at build; the rest render per request (never at build, when the API may be unreachable); the API responses are
// data-cached for an hour, so this costs the API at most one call per sitemap per hour.
const revalidate = 3600;

export async function generateSitemaps() {
  return sitemapIds().map((id) => ({ id }));
}

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const id = await props.id;
  // static content: prerendered at build, no API call
  if (id === "learn") return learnSitemap();
  await connection();
  if (id === "pages") {
    const [players, festivals, streams] = await Promise.all([
      sitemapFetchOrThrow<SitemapPlayer[]>("/players/sitemap", revalidate),
      sitemapFetchOrThrow<SitemapFestival[]>("/festivals/sitemap", revalidate),
      sitemapFetchOrThrow<SitemapStream[]>("/streams/sitemap", revalidate),
    ]);
    return pagesEntries(players, festivals, streams);
  }
  const k = parsePostsId(id);
  if (k === null) return [];
  // Same URL as /sitemap.xml's call → shared through Next's data cache.
  const start = (await chunkIndex())[k];
  // Chunk 0 starts at the beginning; a later one exists only while the index lists it.
  if (k > 0 && !start) return [];
  const cursor = start?.cursor ? `&cursor=${encodeURIComponent(start.cursor)}` : "";
  const rows = await sitemapFetchOrThrow<SitemapPost[]>(`/posts/sitemap?limit=${SITEMAP_CHUNK}${cursor}`, revalidate);
  return rows.flatMap(postEntries);
}
