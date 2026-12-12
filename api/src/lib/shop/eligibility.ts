// api/src/lib/shop/eligibility.ts — who may order a prize, and the «Океан» ladder order. Pure: routes pass the facts in.
// Owner, 2026-12-12: for now the only prize rule is account age; Telegram / check-ins / one-per-month may return later.
import { OCEAN, type ShopItem } from "./catalog";

export const PRIZE_MIN_ACCOUNT_DAYS = 30;

export type PrizeBlock = "account_too_new";

export interface PrizeFacts {
  createdAt: Date;
  now: Date;
}

export function prizeBlocks(f: PrizeFacts): PrizeBlock[] {
  const out: PrizeBlock[] = [];
  if (f.now.getTime() - f.createdAt.getTime() < PRIZE_MIN_ACCOUNT_DAYS * 86_400_000) out.push("account_too_new");
  return out;
}

/** The id of the badge that must be owned first, or null when `item` can be bought now. */
export function ladderBlock(item: ShopItem, owned: ReadonlySet<string>): string | null {
  if (item.slot !== "BADGE" || item.rank === 1) return null;
  const prev = OCEAN[item.rank! - 2];
  return owned.has(prev.id) ? null : prev.id;
}
