import { describe, it, expect } from "vitest";
import { acceptsStakes, expectedPayout, quickAmounts, outcomeLabel, marketQuestion } from "./markets";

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
