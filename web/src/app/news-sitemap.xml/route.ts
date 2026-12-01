import { newsSitemapXml, sitemapFetch, type SitemapPost } from "@/lib/sitemap";

// Google News sitemap: posts of the last 48 h, refreshed every 10 minutes.
export const revalidate = 600;

export async function GET() {
  // The API clamps `since` to the last 48 h, so a fixed value keeps the URL (and Next's data cache) stable.
  const posts = (await sitemapFetch<SitemapPost[]>("/posts/sitemap?since=1970-01-01", revalidate)) ?? [];
  return new Response(newsSitemapXml(posts), { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
