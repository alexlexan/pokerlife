/** Players: GET /players, /players/count, /players/month, /players/:slug, /players/:slug/results (routes/players.ts). */
import { z } from "zod";
import { int, isoDate, nullableDate, num, platformSchema, playerResultSchema, postCategorySchema, postOriginSchema, str, streamKindSchema } from "./common";

/** GET /players — a list item (`PLAYER_LIST_SELECT` + `rank`): what a players-page tile shows. */
export const playerSchema = z.object({
  id: z.string(),
  slug: z.string(),
  nameEn: z.string(),
  nameRu: str,
  country: str,
  flagEmoji: str,
  photoUrl: str,
  totalLive: num,
  totalEarnings: num.describe("Live + online prize total in USD (Player.totalEarnings) — the one total the site shows and ranks by"),
  rank: int.describe("Place in the all-time earnings ranking (live + online); null without totalEarnings"),
});

/**
 * GET /players/month: «Игрок месяца» candidates, best first, all of the same `period`/`month`: this month's live
 * cashes, else the previous month's, else the all-time live leader (`monthEarnings` and `month` null,
 * `monthCashes: 0`, `monthBest: null`).
 */
export const monthPlayerSchema = z.object({
  id: z.string(),
  slug: z.string(),
  nameEn: z.string(),
  nameRu: str,
  country: str,
  flagEmoji: str,
  photoUrl: str,
  totalLive: num,
  totalEarnings: num.describe("Live + online prize total in USD (Player.totalEarnings) — the one total the site shows and ranks by"),
  monthEarnings: num,
  monthCashes: z.int().describe("Live cashes in `month` (UTC calendar month)"),
  monthBest: z
    .object({
      tournament: z.string().describe("Tournament name (the series name when the result has none)"),
      seriesName: str,
      position: int,
      prizeUsd: num,
    })
    .nullable()
    .describe("The biggest live cash in `month` by prizeUsd"),
  period: z.enum(["current", "previous", "allTime"]).describe("Which month the figures are for"),
  month: z.string().regex(/^\d{4}-\d{2}$/).nullable().describe("The month as YYYY-MM (UTC); null for allTime"),
});

/** A post on a player profile (no author block: it is the player). */
export const playerPostSchema = z.object({
  id: z.string(),
  slug: z.string(),
  category: postCategorySchema,
  origin: postOriginSchema,
  title: str,
  titleEn: str,
  untitled: z.boolean(),
  mediaUrls: z.array(z.string()),
  posterUrl: str.describe("TG posts whose media is video only: a cover image we added (credit in the post's imageCredit); null = none"),
  mediaHiddenEn: z.array(z.string()).describe("Images of mediaUrls with Russian text: not shown on the English site"),
  hideEn: z.boolean().describe("The post means nothing in English without its hidden images: English lists leave it out"),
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
  lastLiveAt: nullableDate.describe("When the checker last saw the channel live (kept after it goes offline)"),
  createdAt: isoDate,
  updatedAt: isoDate,
});

/**
 * GET /players/:slug — the profile: the public Player columns (`PLAYER_PROFILE_SELECT`; no aliases, region,
 * activity flags, HM/GPI ranks or hendonmobUrl) plus results, stats, posts and channels.
 */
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
  hendonmobId: str.describe("The web links the Hendon Mob profile by it"),
  totalLive: num,
  totalEarnings: num.describe("Live + online prize total in USD (Player.totalEarnings) — the one total the site shows and ranks by"),
  totalOnline: num.describe("Online winnings in USD: the sum of online results or the stored value, whichever is larger"),
  bestCash: num.describe("Biggest single prize in USD, live or online: from results or the stored value, whichever is larger"),
  city: str,
  titles: int,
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
  bestResult: playerResultSchema.nullable().describe("Biggest prize of all results, live or online"),
  earningsByYear: z.array(z.object({ year: z.int(), total: z.number() })).describe("Live winnings per year in USD, ascending"),
  rank: int.describe("Place in the all-time earnings ranking (live + online); null without totalEarnings"),
});

/** GET /players/:slug/followers — the live followers count (the profile itself is cached). */
export const playerFollowersSchema = z.object({ followersCount: z.int() });

/** GET /players/count — players in the whole list (or matching `q`). */
export const playersCountSchema = z.object({ total: z.int().describe("Players in all, not only the loaded page") });
