import { describe, it, expect } from "vitest";
import type { ShopItem } from "@/types/api";
import { byCategory, featuredProfile, ticketProgress, buyErrorKey, itemTitle, ladderBlocker, FEATURED_PROFILE_IDS } from "./shop";
import { ApiError } from "@/lib/api";

const item = (x: Partial<ShopItem>): ShopItem => ({
  id: "x", category: "TOURNEY", title: "T", titleEn: "T-en", price: 100, usd: null, slot: null, rank: null, soon: false, stock: null, left: null, ...x,
});
const t5 = item({ id: "ticket-5", usd: 5, price: 1500, stock: 40, left: 33 });
const t10 = item({ id: "ticket-10", usd: 10, price: 3000, stock: 15, left: 0 });
const t25 = item({ id: "ticket-25", usd: 25, price: 7500, stock: 4, left: 4 });

describe("byCategory", () => {
  it("splits items keeping catalog order", () => {
    const g = byCategory([t5, item({ id: "merch-cap", category: "MERCH" }), item({ id: "frame-neon", category: "PROFILE", slot: "FRAME" })]);
    expect(g.TOURNEY.map((i) => i.id)).toEqual(["ticket-5"]);
    expect(g.MERCH.map((i) => i.id)).toEqual(["merch-cap"]);
    expect(g.PROFILE.map((i) => i.id)).toEqual(["frame-neon"]);
  });
});

describe("featuredProfile", () => {
  it("returns the four design items in order, skipping missing ones", () => {
    const items = FEATURED_PROFILE_IDS.map((id) => item({ id, category: "PROFILE" }));
    expect(featuredProfile(items.slice().reverse()).map((i) => i.id)).toEqual([...FEATURED_PROFILE_IDS]);
    expect(featuredProfile([])).toEqual([]);
  });
});

describe("ticketProgress", () => {
  it("points at the cheapest ticket in stock above the balance", () => {
    expect(ticketProgress([t5, t10, t25], 1240)).toEqual({ kind: "short", usd: 5, missing: 260, percent: 82 });
  });
  it("skips sold-out tickets", () => {
    expect(ticketProgress([t5, t10, t25], 2000)).toEqual({ kind: "enough", usd: 5 });
    expect(ticketProgress([{ ...t5, left: 0 }, t10, t25], 2000)).toEqual({ kind: "short", usd: 25, missing: 5500, percent: 26 });
  });
  it("says enough when the balance covers the cheapest ticket in stock", () => {
    expect(ticketProgress([t5], 1500)).toEqual({ kind: "enough", usd: 5 });
  });
  it("is null when no ticket is in stock", () => {
    expect(ticketProgress([{ ...t5, left: 0 }], 100)).toBeNull();
  });
});

describe("buyErrorKey", () => {
  it("maps API codes to message keys", () => {
    expect(buyErrorKey(new ApiError(409, "out_of_stock"))).toBe("errors.outOfStock");
    expect(buyErrorKey(new ApiError(409, "not_enough_points"))).toBe("errors.notEnoughPoints");
    expect(buyErrorKey(new ApiError(403, "not_eligible", null, { blocks: ["account_too_new"] }))).toBe("errors.accountTooNew");
    expect(buyErrorKey(new ApiError(409, "ladder_order"))).toBe("errors.ladderOrder");
    expect(buyErrorKey(new ApiError(409, "already_owned"))).toBe("errors.alreadyOwned");
    expect(buyErrorKey(new ApiError(403, "banned"))).toBe("errors.banned");
    expect(buyErrorKey(new Error("net"))).toBe("errors.generic");
  });
});

describe("itemTitle", () => {
  it("picks the title by locale", () => {
    expect(itemTitle(t5, "ru")).toBe("T");
    expect(itemTitle(t5, "en")).toBe("T-en");
  });
});

describe("ladderBlocker", () => {
  const badge = (rank: number) => item({ id: `ocean-${rank}`, category: "PROFILE", slot: "BADGE", rank });
  const ladder = [badge(1), badge(2), badge(3)];
  it("is the previous «Океан» rank while it is not owned", () => {
    expect(ladderBlocker(ladder[2], ladder, new Set(["ocean-1"]))?.id).toBe("ocean-2");
    expect(ladderBlocker(ladder[1], ladder, new Set())?.id).toBe("ocean-1");
  });
  it("is null once the previous rank is owned, for rank 1 and for non-badges", () => {
    expect(ladderBlocker(ladder[1], ladder, new Set(["ocean-1"]))).toBeNull();
    expect(ladderBlocker(ladder[0], ladder, new Set())).toBeNull();
    expect(ladderBlocker(item({ id: "frame-neon", category: "PROFILE", slot: "FRAME" }), ladder, new Set())).toBeNull();
  });
  it("is null when the previous rank is missing from the catalog", () => {
    expect(ladderBlocker(ladder[2], [ladder[2]], new Set())).toBeNull();
  });
});
