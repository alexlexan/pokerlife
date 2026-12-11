import { describe, expect, it } from "vitest";
import { lastYearGrowth } from "./growth";

describe("lastYearGrowth", () => {
  it("compares the last year with the one before", () =>
    expect(lastYearGrowth([{ year: 2025, total: 100 }, { year: 2026, total: 150 }])).toBe(50));
  it("can fall", () => expect(lastYearGrowth([{ year: 2025, total: 200 }, { year: 2026, total: 50 }])).toBe(-75));
  it("nothing to compare with", () => {
    expect(lastYearGrowth([{ year: 2026, total: 10 }])).toBeNull();
    expect(lastYearGrowth([{ year: 2025, total: 0 }, { year: 2026, total: 10 }])).toBeNull();
  });
});
