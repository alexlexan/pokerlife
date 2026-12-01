import { chunkIndex, sitemapIndexEntries, sitemapIndexXml, xmlResponse } from "@/lib/sitemap";

// The sitemap index: /sitemaps/sitemap/pages.xml and the non-empty /sitemaps/sitemap/posts-<k>.xml (app/sitemaps/sitemap.ts).
export const revalidate = 3600;

export async function GET() {
  return xmlResponse(sitemapIndexXml(sitemapIndexEntries(await chunkIndex())));
}
