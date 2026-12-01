/** Posts: GET /posts, GET /posts/:slug, GET /posts/likes, POST /posts/:id/like (lib/postDto.ts builds the shapes). */
import { z } from "zod";
import { int, isoDate, postCategorySchema, postOriginSchema, str } from "./common";

/** Author block of a post (`authorSelect` in lib/postDto.ts). */
export const postAuthorSchema = z.object({
  id: z.string(),
  slug: z.string(),
  nameEn: z.string(),
  nameRu: str,
  photoUrl: str,
});

export const postMediaSourceSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  avatarUrl: str,
});

/**
 * Post as listed (GET /posts, festival news, stream page): excerpts instead of the full text, no viewer state
 * (`likedByMe` comes from GET /posts/likes).
 */
export const postSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  category: postCategorySchema,
  origin: postOriginSchema,
  title: str.describe("Set for WEB/DATA posts (rewritten news); TG posts keep the headline in the text"),
  titleEn: str,
  mediaUrls: z.array(z.string()),
  createdAt: isoDate,
  likeCount: z.int(),
  commentsCount: z.int(),
  player: postAuthorSchema.nullable(),
  mediaSource: postMediaSourceSchema.nullable(),
  excerpt: str.describe("Plain-text start of the post (markdown stripped, line breaks kept, ≤ 600 chars). With `?lang` it is that language's."),
  excerptEn: str.optional().describe("Only when the list was requested without `?lang`"),
});

/** GET /posts/:slug — the full post (post page, feed modal). */
export const postSchema = z.object({
  id: z.string(),
  slug: z.string(),
  playerId: str,
  mediaSourceId: str,
  category: postCategorySchema,
  text: str,
  textEn: str.describe("English translation; null until translated"),
  mediaUrls: z.array(z.string()),
  published: z.boolean(),
  origin: postOriginSchema,
  title: str,
  titleEn: str,
  sourceUrls: z.array(z.string()),
  imageCredit: str,
  festivalId: str,
  eventId: str,
  likeCount: z.int(),
  createdAt: isoDate,
  updatedAt: isoDate,
  player: postAuthorSchema.nullable(),
  mediaSource: postMediaSourceSchema.nullable(),
  players: z.array(postAuthorSchema).describe("Every player the post is about (besides the TG author in `player`)"),
  commentsCount: z.int(),
  likedByMe: z.boolean(),
});

/** GET /posts/likes?ids= */
export const postLikesSchema = z.object({ liked: z.array(z.string()) });

/** POST /posts/:id/like */
export const likeToggleSchema = z.object({ liked: z.boolean(), likeCount: z.int() });
