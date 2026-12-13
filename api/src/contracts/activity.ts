// api/src/contracts/activity.ts — /me/predictions, /me/referrals, /me/points/history, /me/referrer (routes/me-activity.ts).
import { z } from "zod";
import { userLookSchema } from "./common";
import { marketSchema, myStakeSchema } from "./markets";

export const myMarketsSchema = z.object({
  markets: z.array(marketSchema).describe("Markets the user has a stake in, newest stake first (50)"),
  stakes: z.array(myStakeSchema).describe("The user's stakes in those markets"),
});

export const myReferralsSchema = z.object({
  code: z.string().describe("The link is /r/<code>"),
  count: z.int(),
  earned: z.int().describe("Sum of REFERRAL entries"),
  friends: z.array(z.object({ name: z.string().nullable(), image: z.string().nullable(), look: userLookSchema })).describe("Up to 5, newest first"),
});

export const pointsReasonSchema = z.enum(["SIGNUP", "CHECKIN", "STAKE", "PAYOUT", "REFUND", "ADJUST", "SPEND", "QUIZ", "REFERRAL", "ACHIEVEMENT"]);

export const pointsHistoryEntrySchema = z.object({
  id: z.string(),
  delta: z.int(),
  reason: pointsReasonSchema,
  createdAt: z.string(),
  market: z.object({ slug: z.string(), question: z.string(), questionEn: z.string().nullable() }).nullable(),
  outcome: z.object({ label: z.string(), labelEn: z.string().nullable() }).nullable().describe("STAKE: the outcome staked on"),
  friend: z.object({ name: z.string().nullable() }).nullable().describe("REFERRAL: whose earning"),
  source: z.enum(["CHECKIN", "QUIZ", "PAYOUT"]).nullable().describe("REFERRAL: what the friend earned"),
  shopItem: z.object({ id: z.string(), title: z.string(), titleEn: z.string() }).nullable()
    .describe("SPEND / shop REFUND: the catalog item bought or refunded"),
  achievement: z.object({ key: z.string(), title: z.string(), titleEn: z.string() }).nullable()
    .describe("ACHIEVEMENT: which achievement"),
});

export const pointsHistorySchema = z.object({
  entries: z.array(pointsHistoryEntrySchema),
  nextCursor: z.string().nullable(),
});

export const referrerClaimSchema = z.object({
  linked: z.boolean(),
  reason: z.enum(["unknown", "self", "already", "cycle", "too_late"]).nullable(),
});

export const myCountsSchema = z.object({
  predictions: z.int().describe("Markets with my stake that are OPEN or CLOSED (no result yet)"),
  subscriptions: z.int().describe("All my subscriptions: players, streamers, media"),
});
