import { connection } from "next/server";
import { chunkIndex, learnLastModified, sitemapIndexEntries, sitemapIndexXml, xmlResponse } from "@/lib/sitemap";

// The sitemap index: /sitemaps/sitemap/pages.xml, /sitemaps/sitemap/learn.xml and the non-empty /sitemaps/sitemap/posts-<k>.xml (app/sitemaps/sitemap.ts).
// Per request (not prerendered at build); the chunk table is data-cached for an hour. With the API down the index
// still answers 200 with `pages` and `learn` (learn needs no API; pages answers 500 itself until the API is back),
// only the post chunks are left out until the next request that reaches the API.
export async function GET() {
  await connection();
  const [chunks, learnModified] = await Promise.all([
    chunkIndex().catch((e: unknown) => {
      console.error(e);
      return null;
    }),
    learnLastModified(),
  ]);
  return xmlResponse(sitemapIndexXml(sitemapIndexEntries(chunks, learnModified)));
}
