/** Posts: GET /posts, GET /posts/:slug, GET /posts/stats, POST /posts/:id/like (lib/postDto.ts builds the shapes). */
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

/** The series a post is about (badge on a feed card, links to /events/:slug). */
export const postFestivalSchema = z.object({
  slug: z.string(),
  series: str.describe("Short tour name for the badge (WSOP, EPT, RPT…); null — use the festival name"),
  nameEn: z.string(),
  nameRu: str,
});

/**
 * Post as listed (GET /posts, festival news, stream page): excerpts instead of the full text, no viewer state
 * (`likedByMe` and live counters come from GET /posts/stats).
 */
export const postSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  category: postCategorySchema,
  origin: postOriginSchema,
  title: str.describe("Always set for WEB/DATA posts; TG posts: the headline the moderator chose (null = none or not decided, see `untitled`)"),
  titleEn: str,
  untitled: z.boolean().describe("TG posts: true = deliberately no headline (the text is a caption); false + null title = legacy, the web derives one"),
  mediaUrls: z.array(z.string()),
  posterUrl: str.describe("TG posts whose media is video only: a cover image we added (credit in the post's imageCredit); null = none"),
  mediaHiddenEn: z.array(z.string()).describe("Images of mediaUrls with Russian text: not shown on the English site"),
  hideEn: z.boolean().describe("The post means nothing in English without its hidden images: English lists leave it out"),
  createdAt: isoDate,
  likeCount: z.int(),
  commentsCount: z.int(),
  player: postAuthorSchema.nullable(),
  mediaSource: postMediaSourceSchema.nullable(),
  festival: postFestivalSchema.nullable().describe("The series the post is about; null = none"),
  excerpt: str.describe("Plain-text start of the post (markdown stripped, line breaks kept, ≤ 600 chars). With `?lang` it is that language's."),
  excerptEn: str.optional().describe("Only when the list was requested without `?lang`"),
});

/** GET /posts/:slug — the full post (post page, feed modal); `postDetailSelect` in lib/postDto.ts. */
export const postSchema = z.object({
  id: z.string(),
  slug: z.string(),
  category: postCategorySchema,
  text: str,
  textEn: str.describe("English translation; null until translated"),
  mediaUrls: z.array(z.string()),
  posterUrl: str.describe("TG posts whose media is video only: a cover image we added (credit in the post's imageCredit); null = none"),
  mediaHiddenEn: z.array(z.string()).describe("Images of mediaUrls with Russian text: not shown on the English site"),
  hideEn: z.boolean().describe("The post means nothing in English without its hidden images: English lists leave it out"),
  origin: postOriginSchema,
  title: str,
  titleEn: str,
  untitled: z.boolean(),
  imageCredit: str,
  likeCount: z.int(),
  createdAt: isoDate,
  updatedAt: isoDate,
  player: postAuthorSchema.nullable(),
  mediaSource: postMediaSourceSchema.nullable(),
  players: z.array(postAuthorSchema).describe("Every player the post is about (besides the TG author in `player`)"),
  commentsCount: z.int(),
  likedByMe: z.boolean(),
  xUrl: str.describe("Posts taken from X: the original post on x.com (show a link to it); null for every other post"),
  noindex: z.boolean().describe("Thin TG post (short caption, no video): the page carries noindex and is not in the sitemaps"),
});

/** GET /posts/stats?ids= — live counters (lists and pages are cached, these never are) + the viewer's like. */
export const postStatsSchema = z.object({
  stats: z.array(
    z.object({
      id: z.string(),
      likeCount: z.int(),
      commentsCount: z.int(),
      likedByMe: z.boolean().describe("Always false for a guest"),
    }),
  ).describe("One entry per published post among the ids, in the order asked"),
});

/** POST /posts/:id/like */
export const likeToggleSchema = z.object({ liked: z.boolean(), likeCount: z.int() });
