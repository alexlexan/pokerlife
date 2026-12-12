import { describe, it, expect } from "vitest";
import { acceptsStakes, expectedPayout, quickAmounts, outcomeLabel, marketQuestion, marketOfDay, shownOutcomes } from "./markets";

describe("expectedPayout", () => {
  it("stake × new pool / new outcome pool, rounded down", () => {
    expect(expectedPayout(10, 30, 100)).toBe(27); // 10 × 110 / 40 = 27.5
    expect(expectedPayout(50, 0, 0)).toBe(50); // first stake gets itself back
    expect(expectedPayout(0, 30, 100)).toBe(0);
  });
});

describe("quickAmounts", () => {
  it("+10/+50/+100 within balance", () => {
    expect(quickAmounts(70)).toEqual([10, 50]);
    expect(quickAmounts(500)).toEqual([10, 50, 100]);
  });
});

describe("labels", () => {
  const o = { label: "Да", labelEn: "Yes" };
  it("EN falls back to RU", () => {
    expect(outcomeLabel(o, "en")).toBe("Yes");
    expect(outcomeLabel({ label: "Да", labelEn: null }, "en")).toBe("Да");
    expect(outcomeLabel(o, "ru")).toBe("Да");
    expect(marketQuestion({ question: "Кто?", questionEn: null }, "en")).toBe("Кто?");
  });
});

describe("acceptsStakes", () => {
  const closesAt = "2026-12-10T18:00:00Z";
  const at = Date.parse(closesAt);
  it("OPEN until closesAt; trusts the server while the clock is unknown", () => {
    expect(acceptsStakes({ status: "OPEN", closesAt }, at - 1)).toBe(true);
    expect(acceptsStakes({ status: "OPEN", closesAt }, at)).toBe(false);
    expect(acceptsStakes({ status: "OPEN", closesAt }, null)).toBe(true);
    expect(acceptsStakes({ status: "CLOSED", closesAt }, null)).toBe(false);
  });
});

describe("marketOfDay", () => {
  const m = (slug: string, pool: number, status = "OPEN", closesAt = "2099-01-01T00:00:00Z") => ({ slug, pool, status, closesAt });
  const now = Date.parse("2026-12-10T12:00:00Z");

  it("picks the open market with the biggest pool", () => {
    expect(marketOfDay([m("a", 100), m("b", 4820), m("c", 300)], now)?.slug).toBe("b");
  });

  it("skips markets that no longer take stakes", () => {
    const markets = [m("big-closed", 9000, "CLOSED"), m("big-past", 8000, "OPEN", "2026-12-10T11:00:00Z"), m("small", 10)];
    expect(marketOfDay(markets, now)?.slug).toBe("small");
    // during SSR (now = null) an OPEN market is trusted as open
    expect(marketOfDay(markets, null)?.slug).toBe("big-past");
  });

  it("nothing without open markets", () => {
    expect(marketOfDay(undefined, now)).toBeUndefined();
    expect(marketOfDay([], now)).toBeUndefined();
    expect(marketOfDay([m("x", 50, "RESOLVED")], now)).toBeUndefined();
  });
});

describe("shownOutcomes", () => {
  const o = [
    { id: "a", pool: 500 },
    { id: "b", pool: 300 },
    { id: "c", pool: 100 },
  ];
  it("by pool without stakes", () => {
    expect(shownOutcomes(o, new Set(), 2).map((x) => x.id)).toEqual(["a", "b"]);
  });
  it("staked outcomes come first, so they fit the limit", () => {
    expect(shownOutcomes(o, new Set(["c"]), 2).map((x) => x.id)).toEqual(["c", "a"]);
  });
});
