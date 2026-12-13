import { describe, it, expect } from "vitest";
import type { Achievement, MyAchievement } from "@/types/api";
import { anniversaryDaysLeft, cardProgress, earnedCount, questState, questToday, showcaseItems } from "./achievement";

const tier = (threshold: number, points: number, label: string | null = null) => ({ threshold, points, label, labelEn: label });
const a = (x: Partial<Achievement>): Achievement => ({
  key: "bullseye", number: 2, section: "PREDICTIONS", icon: "bullseye", rarity: "standard", secret: false, quest: false, soon: false, dailyCap: null,
  title: "В точку", titleEn: "Bullseye", description: "d", descriptionEn: "d", tiers: [tier(10, 40), tier(50, 100), tier(200, 300)], ...x,
});
const mine = (x: Partial<MyAchievement>): MyAchievement => ({ key: "bullseye", progress: 0, current: 0, tier: 0, taken: false, today: 0, medal: "locked", tierAt: null, ...x });

describe("cardProgress", () => {
  it("counts to the next tier, with a bar while in progress", () => {
    expect(cardProgress(a({}), mine({ progress: 22, tier: 1, medal: "bronze" }), null)).toEqual({
      tier: 1, medal: "bronze", count: { value: 22, target: 50 }, pct: 0.44, received: false, started: true, isNew: false,
    });
  });
  it("caps at the last tier; locked without my row (counter, no bar)", () => {
    expect(cardProgress(a({}), mine({ progress: 260, tier: 3, medal: "gold" }), null)).toMatchObject({ count: { value: 200, target: 200 }, pct: null, received: true });
    expect(cardProgress(a({}), undefined, null)).toMatchObject({ tier: 0, medal: "locked", count: { value: 0, target: 10 }, pct: null, started: false });
  });
  it("single step of 1: «0 / 1» without a bar; a single step above 1 has a bar", () => {
    expect(cardProgress(a({ tiers: [tier(1, 20)] }), undefined, null)).toMatchObject({ count: { value: 0, target: 1 }, pct: null });
    expect(cardProgress(a({ tiers: [tier(1, 20)] }), mine({ progress: 1, tier: 1, medal: "gold" }), null)).toMatchObject({ received: true });
    expect(cardProgress(a({ tiers: [tier(5, 120)] }), mine({ progress: 2 }), null)).toMatchObject({ count: { value: 2, target: 5 }, pct: 0.4, medal: "locked" });
  });
  it("labelled tiers have no counter", () => {
    expect(cardProgress(a({ tiers: [tier(1, 40, "топ-100"), tier(2, 100, "топ-10"), tier(3, 300, "№1")] }), undefined, null)).toMatchObject({ count: null, pct: null });
  });
  it("new when the tier went up after the previous visit", () => {
    const m = mine({ tier: 1, medal: "bronze", progress: 10, tierAt: "2026-12-13T10:00:00Z" });
    expect(cardProgress(a({}), m, Date.parse("2026-12-12T00:00:00Z")).isNew).toBe(true);
    expect(cardProgress(a({}), m, Date.parse("2026-12-14T00:00:00Z")).isNew).toBe(false);
    expect(cardProgress(a({}), m, null).isNew).toBe(false);
  });
});

describe("earnedCount / showcaseItems", () => {
  const catalog = [a({}), a({ key: "run-good", icon: "four-leaf-clover", secret: true, title: null, titleEn: null })];
  const items = [mine({ tier: 1, medal: "bronze" }), mine({ key: "gone", tier: 2 }), mine({ key: "run-good", tier: 1, medal: "special" })];
  it("counts achievements with a medal that are in the catalog", () => {
    expect(earnedCount(catalog, items)).toBe(2);
  });
  it("showcase keys → medals, secrets revealed, unknown keys dropped", () => {
    const revealed = [{ ...catalog[1], title: "Ран гуд", titleEn: "Run good" }];
    expect(showcaseItems(catalog, { items, revealed, showcase: ["run-good", "gone", "bullseye"] }, "ru")).toEqual([
      { key: "run-good", icon: "four-leaf-clover", medal: "special", title: "Ран гуд" },
      { key: "bullseye", icon: "bullseye", medal: "bronze", title: "В точку" },
    ]);
  });
});

describe("anniversaryDaysLeft", () => {
  const at = (iso: string) => Date.parse(iso);
  it("counts Moscow calendar days to the sign-up date + 1 year", () => {
    expect(anniversaryDaysLeft("2026-03-01T09:00:00Z", at("2026-12-13T09:00:00Z"))).toBe(78);
    // 22:30 UTC is already the next day in Moscow, for both dates
    expect(anniversaryDaysLeft("2026-03-01T22:30:00Z", at("2026-12-13T22:30:00Z"))).toBe(78);
    expect(anniversaryDaysLeft("2025-12-14T12:00:00Z", at("2026-12-13T20:59:00Z"))).toBe(1);
  });
  it("null on the day itself, after it, and on a bad date", () => {
    expect(anniversaryDaysLeft("2025-12-14T12:00:00Z", at("2026-12-13T21:00:00Z"))).toBeNull();
    expect(anniversaryDaysLeft("2024-01-01T00:00:00Z", at("2026-12-13T09:00:00Z"))).toBeNull();
    expect(anniversaryDaysLeft("nope", at("2026-12-13T09:00:00Z"))).toBeNull();
  });
  it("29 February → 1 March", () => {
    expect(anniversaryDaysLeft("2028-02-29T12:00:00Z", at("2029-02-28T12:00:00Z"))).toBe(1);
  });
});

describe("questState", () => {
  it("not a quest → null; soon; take; taken; done at the last tier", () => {
    expect(questState(a({}), undefined)).toBeNull();
    expect(questState(a({ soon: true }), undefined)).toBe("soon");
    const q = a({ key: "reader", quest: true });
    expect(questState(q, undefined)).toBe("take");
    expect(questState(q, mine({ key: "reader", progress: 30, tier: 1, taken: false }))).toBe("take");
    expect(questState(q, mine({ key: "reader", progress: 30, tier: 1, taken: true }))).toBe("taken");
    expect(questState(q, mine({ key: "reader", progress: 500, tier: 3, taken: false }))).toBe("done");
  });
});

describe("questToday", () => {
  const q = a({ key: "reader", quest: true, dailyCap: 30, tiers: [tier(20, 10), tier(100, 20), tier(500, 40)] });
  it("only a taken quest with marks today; capped at the limit", () => {
    expect(questToday(q, mine({ key: "reader", taken: true, today: 0 }))).toBeNull();
    expect(questToday(q, mine({ key: "reader", taken: false, today: 4 }))).toBeNull();
    expect(questToday(a({}), mine({ taken: true, today: 4 }))).toBeNull();
    expect(questToday(q, mine({ key: "reader", taken: true, today: 12 }))).toEqual({ today: 12, cap: 30, capped: false });
    expect(questToday(q, mine({ key: "reader", taken: true, today: 30 }))).toEqual({ today: 30, cap: 30, capped: true });
  });
});
