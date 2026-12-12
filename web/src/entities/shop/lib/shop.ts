// web/src/entities/shop/lib/shop.ts — pure helpers for the points shop (catalog from GET /shop).
import type { MyShop, ShopItem } from "@/types/api";
import { ApiError } from "@/lib/api";

export type ShopCategory = ShopItem["category"];

export const byCategory = (items: readonly ShopItem[]): Record<ShopCategory, ShopItem[]> => ({
  TOURNEY: items.filter((i) => i.category === "TOURNEY"),
  MERCH: items.filter((i) => i.category === "MERCH"),
  PROFILE: items.filter((i) => i.category === "PROFILE"),
});

/** The four profile items the shop page shows (design arHZBVq5K_); the rest is on /shop/profile. */
export const FEATURED_PROFILE_IDS = ["frame-neon", "frame-spade", "ocean-shrimp", "nick-pink"] as const;

export const featuredProfile = (items: readonly ShopItem[]): ShopItem[] =>
  FEATURED_PROFILE_IDS.map((id) => items.find((i) => i.id === id)).filter((i): i is ShopItem => !!i);

/** «Океан» badges go in order: the previous rank to buy first while it is not owned, else null. */
export const ladderBlocker = (item: ShopItem, items: readonly ShopItem[], owned: ReadonlySet<string>): ShopItem | null => {
  if (item.slot !== "BADGE" || !item.rank || item.rank <= 1) return null;
  const prev = items.find((i) => i.slot === "BADGE" && i.rank === item.rank! - 1);
  return prev && !owned.has(prev.id) ? prev : null;
};

type Slot = NonNullable<ShopItem["slot"]>;

/** Which `MyShop.equipped` field a cosmetic slot fills. */
export const EQUIPPED_FIELD: Record<Slot, keyof MyShop["equipped"]> = { FRAME: "frame", NICK: "nick", BADGE: "badge" };

const minPrice = (items: readonly ShopItem[]): number | null => (items.length ? Math.min(...items.map((i) => i.price)) : null);

/** «Билеты от N»: the cheapest ticket that can be bought now (not «soon», stock left). */
export const ticketsFrom = (items: readonly ShopItem[]): number | null =>
  minPrice(items.filter((i) => i.category === "TOURNEY" && !i.soon && (i.left ?? 0) > 0));

/** «Рамки и значки от N»: the cheapest frame or «Океан» badge (nick colours are not in the title). */
export const cosmeticsFrom = (items: readonly ShopItem[]): number | null =>
  minPrice(items.filter((i) => i.category === "PROFILE" && i.slot !== "NICK"));

type PrizeBlocks = readonly MyShop["prizeBlocks"][number][] | undefined;

/** The account is younger than 30 days: tickets and merch are not for it yet. undefined = guest / not loaded. */
export const tooNewForPrizes = (blocks: PrizeBlocks): boolean => !!blocks?.includes("account_too_new");

/** This item can't be ordered yet because of the account age (cosmetics never are). */
export const prizeLocked = (item: Pick<ShopItem, "category">, blocks: PrizeBlocks): boolean =>
  item.category !== "PROFILE" && tooNewForPrizes(blocks);

export type TicketProgress =
  | { kind: "short"; usd: number; missing: number; percent: number }
  | { kind: "enough"; usd: number };

/** «До билета $5 ещё N»: the cheapest ticket with stock left. Null when every ticket is sold out. */
export const ticketProgress = (items: readonly ShopItem[], balance: number): TicketProgress | null => {
  const next = items
    .filter((i) => i.category === "TOURNEY" && !i.soon && (i.left ?? 0) > 0)
    .sort((a, b) => a.price - b.price)[0];
  if (!next) return null;
  const usd = next.usd ?? 0;
  if (balance >= next.price) return { kind: "enough", usd };
  // floor: the bar never reads 100% before the ticket is affordable
  return { kind: "short", usd, missing: next.price - balance, percent: Math.floor((balance / next.price) * 100) };
};

const ERRORS: Record<string, string> = {
  out_of_stock: "errors.outOfStock",
  not_enough_points: "errors.notEnoughPoints",
  ladder_order: "errors.ladderOrder",
  already_owned: "errors.alreadyOwned",
  not_available: "errors.notAvailable",
  banned: "errors.banned",
};

/** Message key in the `shop` namespace for a failed purchase. */
export const buyErrorKey = (e: unknown): string => {
  if (!(e instanceof ApiError) || !e.code) return "errors.generic";
  if (e.code === "not_eligible") {
    const blocks = e.details?.blocks;
    return Array.isArray(blocks) && blocks.includes("account_too_new") ? "errors.accountTooNew" : "errors.generic";
  }
  return ERRORS[e.code] ?? "errors.generic";
};

export const itemTitle = (i: Pick<ShopItem, "title" | "titleEn">, locale: string): string => (locale === "en" ? i.titleEn : i.title);
