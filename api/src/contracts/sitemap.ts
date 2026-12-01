/** Lean lists for the web sitemaps: GET /posts/sitemap (3 variants), /players|/festivals|/streams/sitemap. */
import { z } from "zod";
import { isoDate, str } from "./common";

/** GET /posts/sitemap?cursor=&limit= — a row of a post sitemap chunk (`toSitemapItem` in lib/sitemap.ts). */
export const sitemapPostSchema = z.object({
  slug: z.string(),
  createdAt: isoDate,
  updatedAt: isoDate,
  hasEn: z.boolean(),
  image: str,
});

/** GET /posts/sitemap?since= — a row of the Google News sitemap: plus the titles. */
export const newsSitemapPostSchema = sitemapPostSchema.extend({ title: str, titleEn: str });

/** GET /posts/sitemap?index=1 — where chunk k starts (exclusive id cursor) and its newest edit. */
export const sitemapChunkSchema = z.object({ cursor: str, lastModified: isoDate });

export const sitemapPlayerSchema = z.object({ slug: z.string(), updatedAt: isoDate, photoUrl: str });
export const sitemapFestivalSchema = z.object({ slug: z.string(), updatedAt: isoDate, coverUrl: str });
/** GET /streams/sitemap: active player channels and series broadcasts linked to a series. */
export const sitemapStreamSchema = z.object({ slug: z.string() });
