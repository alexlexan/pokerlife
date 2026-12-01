import { chunkIndex, sitemapIndexEntries, sitemapIndexXml, xmlResponse } from "@/lib/sitemap";

// The sitemap index: /sitemaps/pages.xml and /sitemaps/posts/<k>.xml (route handlers in app/sitemaps).
export const revalidate = 3600;

export async function GET() {
  return xmlResponse(sitemapIndexXml(sitemapIndexEntries(await chunkIndex())));
}
