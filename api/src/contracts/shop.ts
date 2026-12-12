// api/src/contracts/shop.ts — GET /shop, GET /me/shop, POST /me/shop/buy, POST /me/shop/equip (routes/shop.ts, routes/me-shop.ts).
import { z } from "zod";

export const shopItemSchema = z.object({
  id: z.string(),
  category: z.enum(["TOURNEY", "MERCH", "PROFILE"]),
  title: z.string(),
  titleEn: z.string(),
  price: z.int(),
  usd: z.int().nullable(),
  slot: z.enum(["FRAME", "NICK", "BADGE"]).nullable(),
  rank: z.int().nullable().describe("BADGE: place in the «Океан» ladder"),
  soon: z.boolean(),
  stock: z.int().nullable().describe("Prizes: monthly stock"),
  left: z.int().nullable().describe("Prizes: left this month"),
});

export const shopSchema = z.object({
  month: z.string().describe("YYYY-MM, Moscow time"),
  items: z.array(shopItemSchema),
});

export const prizeBlockSchema = z.enum(["account_too_new"]);

export const myShopSchema = z.object({
  points: z.int(),
  owned: z.array(z.string()).describe("Catalog ids of owned cosmetics"),
  equipped: z.object({ frame: z.string().nullable(), nick: z.string().nullable(), badge: z.string().nullable() }),
  prizeBlocks: z.array(prizeBlockSchema).describe("Empty = may order a prize now"),
  orders: z.array(z.object({
    id: z.string(), itemId: z.string(), price: z.int(), status: z.enum(["NEW", "DONE", "CANCELLED"]),
    details: z.string().nullable(), note: z.string().nullable(), createdAt: z.string(),
  })).describe("Prize orders, newest first (20)"),
});

export const buyBodySchema = z.object({
  itemId: z.string().max(40),
  requestId: z.uuid(),
  details: z.string().trim().max(200).nullish(),
});

export const buyResultSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("order"), orderId: z.string(), points: z.int() }),
  z.object({ kind: z.literal("cosmetic"), itemId: z.string(), points: z.int() }),
]);

export const equipBodySchema = z.object({
  slot: z.enum(["FRAME", "NICK", "BADGE"]),
  itemId: z.string().max(40).nullable().describe("null = take off"),
});
