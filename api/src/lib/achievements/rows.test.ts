import { describe, it, expect } from "vitest";
import { EMPTY_ROW, nextRow, tierFor } from "./rows";

const three = { tiers: [{ threshold: 10, points: 40 }, { threshold: 50, points: 100 }, { threshold: 200, points: 300 }] };

describe("tierFor", () => {
  it("counts the thresholds reached", () => {
    expect([0, 9, 10, 49, 50, 200, 999].map((p) => tierFor(three, p))).toEqual([0, 0, 1, 1, 2, 3, 3]);
  });
});

describe("nextRow", () => {
  it("add increments and reports the new tier", () => {
    expect(nextRow(three, { progress: 9, current: 0, tier: 0 }, { key: "x", add: 1 })).toEqual({ row: { progress: 10, current: 0, tier: 1 }, newTiers: [1] });
  });
  it("set never lowers progress", () => {
    expect(nextRow(three, { progress: 60, current: 0, tier: 2 }, { key: "x", set: 12 }).row.progress).toBe(60);
  });
  it("a jump reports every tier passed", () => {
    expect(nextRow(three, EMPTY_ROW, { key: "x", set: 250 }).newTiers).toEqual([1, 2, 3]);
  });
  it("current is replaced, progress and tier kept", () => {
    expect(nextRow(three, { progress: 4, current: 4, tier: 0 }, { key: "x", current: 0 })).toEqual({ row: { progress: 4, current: 0, tier: 0 }, newTiers: [] });
  });
  it("a tier already held is never reported again", () => {
    expect(nextRow(three, { progress: 10, current: 0, tier: 1 }, { key: "x", set: 10 }).newTiers).toEqual([]);
  });
  it("period: a new period restarts progress from the update (current = the period), the earned tier stays", () => {
    const one = { tiers: [{ threshold: 5, points: 120 }] };
    expect(nextRow(one, { progress: 5, current: 2026, tier: 1 }, { key: "x", set: 1, period: 2027 })).toEqual({ row: { progress: 1, current: 2027, tier: 1 }, newTiers: [] });
    expect(nextRow(one, { progress: 3, current: 2026, tier: 0 }, { key: "x", set: 2, period: 2026 }).row).toEqual({ progress: 3, current: 2026, tier: 0 });
    expect(nextRow(one, { progress: 4, current: 2026, tier: 0 }, { key: "x", set: 5, period: 2026 })).toEqual({ row: { progress: 5, current: 2026, tier: 1 }, newTiers: [1] });
  });
});
