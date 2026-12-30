/** Streams: GET /streams, GET /streams/:slug (routes/streams.ts, `toPublicStream` in lib/streams.ts). */
import { z } from "zod";
import { eventStatusSchema, int, nullableDate, num, platformSchema, str, streamKindSchema } from "./common";
import { postSummarySchema } from "./posts";

/** GET /streams — a tracked channel; offline ones keep their last title/thumbnail. */
export const streamSchema = z.object({
  slug: z.string(),
  kind: streamKindSchema,
  platform: platformSchema,
  channelId: z.string().describe('Twitch login | YouTube "UC…" id | "handle:<x>" while the checker has not resolved it'),
  handle: str.describe("YouTube @handle (without @)"),
  channelName: z.string(),
  avatarUrl: str,
  lang: str,
  isLive: z.boolean(),
  title: str,
  viewerCount: int,
  thumbnailUrl: str,
  videoId: str.describe("YouTube live video id (the embed); null for Twitch and offline"),
  startedAt: nullableDate,
  player: z
    .object({ slug: z.string(), nameEn: z.string(), nameRu: str, photoUrl: str, flagEmoji: str })
    .nullable(),
  festival: z.object({ slug: z.string(), nameEn: z.string(), nameRu: str, coverUrl: str }).nullable(),
});

/** The stream page's sidebar: the linked series (with our players in it) or the linked player. */
export const streamRelatedSchema = z.union([
  z.object({
    festival: z.object({
      slug: z.string(),
      nameEn: z.string(),
      nameRu: str,
      startDate: nullableDate,
      endDate: nullableDate,
      location: str,
      country: str,
      status: eventStatusSchema,
      coverUrl: str,
      eventsCount: z.int(),
    }),
    players: z.array(
      z.object({
        id: z.string(),
        slug: z.string(),
        nameEn: z.string(),
        nameRu: str,
        photoUrl: str,
        flagEmoji: str,
        totalLive: num,
        totalEarnings: num,
      }),
    ),
  }),
  z.object({
    player: z.object({
      id: z.string(),
      slug: z.string(),
      nameEn: z.string(),
      nameRu: str,
      country: str,
      flagEmoji: str,
      photoUrl: str,
      totalLive: num,
      totalEarnings: num,
      bestCash: num,
      titles: int,
      rank: int,
    }),
  }),
]);

/** GET /streams/:slug — the stream page. */
export const streamDetailSchema = streamSchema.extend({
  id: z.string().describe("Stream id: POST /subscriptions {streamId} follows a channel without a player"),
  related: streamRelatedSchema.nullable(),
  posts: z.array(postSummarySchema).describe("Latest posts of the series/player (≤3)"),
  alsoLive: z.array(streamSchema).describe("All other live streams, list order (the site puts its language first and shows 4)"),
});
