// api/src/contracts/learn.ts — GET /learn/quiz (routes/learn.ts), POST /me/quiz (routes/me.ts).
import { z } from "zod";

const category = z.enum(["high_card", "pair", "two_pair", "trips", "straight", "flush", "full_house", "quads", "straight_flush"]);
export const quizAnswerSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal("split")]);
export const quizDealSchema = z.object({
  id: z.string(),
  board: z.array(z.string()),
  players: z.array(z.object({
    name: z.object({ ru: z.string(), en: z.string() }),
    seat: z.int(),
    marker: z.enum(["D", "SB", "BB"]).nullable(),
    cards: z.array(z.string()),
    best: z.object({ category, cards: z.array(z.string()) }),
  })),
  answer: quizAnswerSchema,
});
export const quizSchema = z.object({ deals: z.array(quizDealSchema) });
export const quizResultSchema = z.object({ perfect: z.boolean(), awarded: z.boolean(), points: z.int() });
