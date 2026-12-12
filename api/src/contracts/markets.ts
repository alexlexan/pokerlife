// api/src/contracts/markets.ts — predictions: GET /markets, /markets/:slug, POST /markets/:slug/stakes (routes/markets.ts),
// /me/points, /me/checkin, /me/stakes (routes/me.ts), /points/leaderboard (routes/points.ts).
import { z } from "zod";
import { userLookSchema } from "./common";

export const marketStatusSchema = z.enum(["DRAFT", "OPEN", "CLOSED", "RESOLVED", "VOID"]);

export const marketOutcomeSchema = z.object({
  id: z.string(),
  label: z.string(),
  labelEn: z.string().nullable(),
  pool: z.int().describe("Points staked on this outcome"),
  pct: z.int().describe("Share of the market pool, 0–100"),
  player: z.object({ slug: z.string(), photoUrl: z.string().nullable() }).nullable(),
});

export const marketSchema = z.object({
  slug: z.string(),
  kind: z.string().describe("Free label: WINNER | YES_NO | OVER_UNDER | …"),
  question: z.string(),
  questionEn: z.string().nullable(),
  rules: z.string().nullable(),
  rulesEn: z.string().nullable(),
  closesAt: z.string(),
  status: marketStatusSchema.describe("Effective: an OPEN market past closesAt is CLOSED"),
  winnerId: z.string().nullable(),
  resolvedAt: z.string().nullable(),
  festival: z.object({ slug: z.string(), series: z.string().nullable(), nameEn: z.string(), nameRu: z.string().nullable() }).nullable(),
  player: z.object({ slug: z.string(), nameEn: z.string(), nameRu: z.string().nullable(), photoUrl: z.string().nullable() }).nullable(),
  outcomes: z.array(marketOutcomeSchema),
  pool: z.int(),
  predictions: z.int().describe("Number of stakes"),
});

export const marketsPageSchema = z.object({ markets: z.array(marketSchema) });

export const marketStakeSchema = z.object({
  outcomeId: z.string(),
  amount: z.int(),
  createdAt: z.string(),
  user: z.object({ name: z.string().nullable(), image: z.string().nullable(), look: userLookSchema }).nullable(),
});

export const marketDetailSchema = marketSchema.extend({ recent: z.array(marketStakeSchema) });

export const stakePlacedSchema = z.object({ stakeId: z.string(), balance: z.int() });

export const myPointsSchema = z.object({
  points: z.int(),
  inStakes: z.int().describe("Points in unsettled stakes"),
  rank: z.int().nullable().describe("Place in the leaderboard; null with 0 points"),
  checkinAvailable: z.boolean(),
});

export const checkinSchema = z.object({ granted: z.boolean(), points: z.int() });

export const myStakeSchema = z.object({
  id: z.string(),
  amount: z.int(),
  payout: z.int().nullable(),
  createdAt: z.string(),
  outcome: z.object({ id: z.string(), label: z.string(), labelEn: z.string().nullable() }),
  market: z.object({ slug: z.string(), question: z.string(), questionEn: z.string().nullable(), status: marketStatusSchema, closesAt: z.string() }),
});

export const myStakesSchema = z.object({ stakes: z.array(myStakeSchema) });

export const leaderSchema = z.object({
  rank: z.int(), name: z.string().nullable(), image: z.string().nullable(), look: userLookSchema, points: z.int(),
});
export const leaderboardSchema = z.object({ leaders: z.array(leaderSchema) });
