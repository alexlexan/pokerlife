/** Players: GET /players, /players/month, /players/:slug, /players/:slug/results (routes/players.ts). */
import { z } from "zod";
import { int, isoDate, nullableDate, num, platformSchema, playerResultSchema, postCategorySchema, postOriginSchema, str, streamKindSchema } from "./common";

/** GET /players — a list item (`PLAYER_LIST_SELECT` + `rank`). */
export const playerSchema = z.object({
  id: z.string(),
  slug: z.string(),
  nameEn: z.string(),
  nameRu: str,
  country: str,
  flagEmoji: str,
  photoUrl: str,
  totalLive: num,
  totalOnline: num,
  bestCash: num,
  hendonmobId: str,
  tgChannel: str,
  twitchChannel: str,
  youtubeChannel: str,
  city: str,
  titles: int,
  rank: int.describe("Place in the all-time live earnings ranking; null without totalLive"),
});

/**
 * GET /players/month: «Игрок месяца» candidates, best first. `monthEarnings` is null only for the fallback
 * (nobody cashed this month yet → the all-time live leader).
 */
export const monthPlayerSchema = z.object({
  id: z.string(),
  slug: z.string(),
  nameEn: z.string(),
  nameRu: str,
  flagEmoji: str,
  photoUrl: str,
  totalLive: num,
  monthEarnings: num,
});

/** A post on a player profile (no author block: it is the player). */
export const playerPostSchema = z.object({
  id: z.string(),
  slug: z.string(),
  category: postCategorySchema,
  origin: postOriginSchema,
  title: str,
  titleEn: str,
  mediaUrls: z.array(z.string()),
  createdAt: isoDate,
  likeCount: z.int(),
  commentsCount: z.int(),
  excerpt: str,
  excerptEn: str,
});

/** A channel on a player profile: the stored row, stale live flag cleared, `lastChecked` left out. */
export const playerStreamSchema = z.object({
  id: z.string(),
  slug: z.string(),
  kind: streamKindSchema,
  platform: platformSchema,
  channelId: z.string(),
  handle: str.describe("YouTube @handle (without @)"),
  channelName: z.string(),
  avatarUrl: str,
  lang: str,
  playerId: str,
  festivalId: str,
  active: z.boolean(),
  isLive: z.boolean(),
  title: str,
  viewerCount: int,
  thumbnailUrl: str,
  videoId: str,
  startedAt: nullableDate,
  createdAt: isoDate,
  updatedAt: isoDate,
});

/** GET /players/:slug — the profile: every Player column plus results, stats, posts and channels. */
export const playerDetailSchema = z.object({
  id: z.string(),
  slug: z.string(),
  nameEn: z.string(),
  nameRu: str,
  country: str,
  flagEmoji: str,
  bio: str,
  bioRu: str,
  photoUrl: str,
  tgChannel: str,
  twitchChannel: str,
  youtubeChannel: str,
  hendonmobId: str,
  hendonmobUrl: str,
  totalLive: num,
  totalOnline: num,
  bestCash: num,
  city: str,
  titles: int,
  aliases: z.array(z.string()),
  region: z.enum(["CIS", "OTHER"]).nullable(),
  isActive: z.boolean(),
  lastActiveAt: nullableDate,
  hmAllTimeRank: int,
  hmCountryRank: int,
  gpiRank: int,
  createdAt: isoDate,
  updatedAt: isoDate,
  results: z.array(playerResultSchema).describe("Only the last 2 years; older ones via GET /players/:slug/results"),
  streams: z.array(playerStreamSchema),
  followersCount: z.int(),
  postsCount: z.int(),
  posts: z.array(playerPostSchema),
  resultsTotal: z.int().describe("All-time count of live results (`results` holds only the last 2 years)"),
  onlineResultsTotal: z.int(),
  finalTablesTotal: z.int(),
  bestResult: playerResultSchema.nullable(),
  earningsByYear: z.array(z.object({ year: z.int(), total: z.number() })).describe("Live winnings per year in USD, ascending"),
  rank: int.describe("Place in the all-time live earnings ranking; null without totalLive"),
});
