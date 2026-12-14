// api/src/contracts/follows.ts — tab «Подписки»: GET /me/subscriptions (routes/me-subscriptions.ts), PATCH /subscriptions/:id.
import { z } from "zod";
import { nullableDate, num, platformSchema, str } from "./common";

export const followKindSchema = z.enum(["PLAYER", "STREAMER", "MEDIA"]);

export const followItemSchema = z.object({
  id: str.describe("Subscription id (DELETE / PATCH /subscriptions/:id); null for a suggestion"),
  kind: followKindSchema.describe("STREAMER = a Twitch/YouTube channel without a player"),
  targetId: z.string().describe("Player | Stream | MediaSource id: POST /subscriptions {playerId|streamId|mediaSourceId}"),
  slug: z.string(),
  nameEn: z.string().describe("Player nameEn | channel name | media name"),
  nameRu: str.describe("Players only"),
  avatarUrl: str,
  href: str.describe("/players/<slug> | /streams/<slug> | a media's t.me / x.com link; null when a media has none"),
  notify: z.boolean().describe("The bell; false for a suggestion"),
  live: z.object({ viewers: z.int().nullable() }).nullable().describe("Live now (checker-confirmed within 10 min)"),
  platform: platformSchema.nullable().describe("Streamers; players: their live channel's, else their first channel's"),
  prizeTotal: num.describe("Players: totalEarnings (live + online), USD"),
  lastPostAt: nullableDate.describe("Players / media: newest published post"),
  lastLiveAt: nullableDate.describe("Streamers: when the checker last saw the channel live; players only in /me/notifications `streams` (their newest channel)"),
  hasStream: z.boolean().describe("Players: has an active channel («Игрок · Стример»); streamers: true"),
});

export const myFollowsSchema = z.object({
  items: z.array(followItemSchema).describe("My subscriptions: live first, then the newest subscription"),
  suggestions: z
    .array(followItemSchema)
    .describe("≤5 targets I don't follow: live channels, then players, then media by followers; ≤3 of a kind"),
});

export const subscriptionNotifySchema = z.object({ id: z.string(), notify: z.boolean() });
