import { describe, expect, it } from "vitest";
import { allowance, dayKey, monthKey, unitsForUsd } from "./budget";

describe("budget", () => {
  it("converts dollars to post reads", () => {
    expect(unitsForUsd(50)).toBe(10000);
    expect(unitsForUsd(0.004)).toBe(0);
  });
  it("spreads the month's remainder over the days left", () => {
    const dec1 = new Date("2026-12-01T10:00:00Z"); // 31 days left
    expect(allowance(3100, { month: 0, today: 0 }, dec1)).toBe(100);
    expect(allowance(3100, { month: 40, today: 40 }, dec1)).toBe(60);
    // a quiet first half leaves more per day for the rest
    const dec17 = new Date("2026-12-17T00:00:00Z"); // 15 days left
    expect(allowance(3100, { month: 100, today: 0 }, dec17)).toBe(200);
  });
  it("never exceeds the month and never goes negative", () => {
    const dec31 = new Date("2026-12-31T23:00:00Z");
    expect(allowance(3100, { month: 3000, today: 0 }, dec31)).toBe(100);
    expect(allowance(3100, { month: 3100, today: 0 }, dec31)).toBe(0);
    expect(allowance(3100, { month: 3200, today: 300 }, dec31)).toBe(0);
  });
  it("keys counters by UTC day and month", () => {
    const d = new Date("2026-12-11T23:59:00Z");
    expect(monthKey(d)).toBe("2026-12");
    expect(dayKey(d)).toBe("2026-12-11");
  });
});
