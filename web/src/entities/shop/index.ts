// web/src/entities/shop/index.ts — the points shop catalog and my purchases. Import from "@/entities/shop" only.
export { SHOP_KEY, MY_SHOP_KEY, shopQuery } from "./api/queries";
export { useShop, useMyShop } from "./api/use-shop";
export {
  byCategory, featuredProfile, ticketProgress, buyErrorKey, itemTitle, ladderBlocker, FEATURED_PROFILE_IDS,
  ticketsFrom, cosmeticsFrom, tooNewForPrizes, prizeLocked, EQUIPPED_FIELD,
} from "./lib/shop";
export type { ShopCategory, TicketProgress } from "./lib/shop";
export { TicketProgressBar } from "./ui/ticket-progress-bar";
