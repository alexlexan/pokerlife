import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { sitemapUrl } from "@/lib/sitemap";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/"] }],
    // learn.xml is also in the index; listed on its own because it needs no API, so crawlers find it during an outage
    sitemap: [`${SITE_URL}/sitemap.xml`, sitemapUrl("learn"), `${SITE_URL}/news-sitemap.xml`],
    host: SITE_URL,
  };
}
