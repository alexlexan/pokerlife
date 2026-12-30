/** Teaching videos: GET /learn/videos, /learn/videos/:slug, /learn/videos/sitemap (routes/learnVideos.ts). */
import { z } from "zod";
import { isoDate, str } from "./common";

export const learnVideoKindSchema = z.enum(["TOURNAMENT", "DEEP_RUN", "HAND", "THEORY"]);
export const learnVideoLangSchema = z.enum(["ru", "en"]);

/** A row of the list. */
export const learnVideoCardSchema = z.object({
  slug: z.string(),
  kind: learnVideoKindSchema,
  title: z.string(),
  posterUrl: z.string(),
  durationSec: z.int(),
  publishedAt: isoDate,
});

export const learnVideoChapterSchema = z.object({ t: z.int().describe("Start, seconds"), title: z.string() });

export const learnVideoPlayerSchema = z.object({ slug: z.string(), nameEn: z.string(), nameRu: str });
export const learnVideoFestivalSchema = z.object({ slug: z.string(), nameEn: z.string(), nameRu: str });

export const learnVideoDetailSchema = learnVideoCardSchema.extend({
  lang: learnVideoLangSchema,
  langs: z.array(learnVideoLangSchema).describe("Languages the video is visible in"),
  description: z.string(),
  url1080: str,
  url720: str,
  width: z.int(),
  height: z.int(),
  chapters: z.array(learnVideoChapterSchema),
  links: z.array(z.string()).describe("Site paths /learn/…"),
  authorName: str.describe("Who made the review"),
  authorLinks: z.array(z.string()).describe("The author's own pages, https URLs"),
  festival: learnVideoFestivalSchema.nullable(),
  players: z.array(learnVideoPlayerSchema),
  updatedAt: isoDate,
  related: z.array(learnVideoCardSchema).describe("Up to 4: the same kind first, newest first"),
});

export const sitemapLearnVideoSchema = z.object({
  slug: z.string(), lang: learnVideoLangSchema, updatedAt: isoDate, posterUrl: z.string(),
});
