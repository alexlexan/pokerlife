import { connection } from "next/server";
import { chunkIndex, sitemapIndexEntries, sitemapIndexXml, xmlResponse } from "@/lib/sitemap";

// The sitemap index: /sitemaps/sitemap/pages.xml, /sitemaps/sitemap/learn.xml and the non-empty /sitemaps/sitemap/posts-<k>.xml (app/sitemaps/sitemap.ts).
// Per request (not prerendered at build); the chunk table is data-cached for an hour. API down → 500, never an empty index.
export async function GET() {
  await connection();
  return xmlResponse(sitemapIndexXml(sitemapIndexEntries(await chunkIndex())));
}
