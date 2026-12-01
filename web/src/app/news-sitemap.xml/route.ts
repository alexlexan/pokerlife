import { connection } from "next/server";
import { newsSitemapXml, sitemapFetchOrThrow, xmlResponse, type NewsSitemapPost } from "@/lib/sitemap";

// Google News sitemap: posts of the last 48 h. Per request; the API answer is data-cached for 10 minutes.
const revalidate = 600;

export async function GET() {
  await connection();
  // The API clamps `since` to the last 48 h, so a fixed value keeps the URL (and Next's data cache) stable.
  const posts = await sitemapFetchOrThrow<NewsSitemapPost[]>("/posts/sitemap?since=1970-01-01", revalidate);
  return xmlResponse(newsSitemapXml(posts));
}
