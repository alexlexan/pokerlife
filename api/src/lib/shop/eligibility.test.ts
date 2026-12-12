import { describe, it, expect } from "vitest";
import { prizeBlocks, ladderBlock } from "./eligibility";
import { itemById } from "./catalog";

const now = new Date("2026-12-20T12:00:00Z");

describe("prizeBlocks", () => {
  it("passes an account older than 30 days", () => {
    expect(prizeBlocks({ createdAt: new Date("2026-11-01T00:00:00Z"), now })).toEqual([]);
  });
  it("blocks a 10-day-old account", () => {
    expect(prizeBlocks({ createdAt: new Date("2026-12-10T12:00:00Z"), now })).toEqual(["account_too_new"]);
  });
  it("counts exactly 30 days as old enough", () => {
    expect(prizeBlocks({ createdAt: new Date("2026-11-20T12:00:00Z"), now })).toEqual([]);
  });
});

describe("ladderBlock", () => {
  const shrimp = itemById("ocean-shrimp")!, fish = itemById("ocean-fish")!, neon = itemById("frame-neon")!;
  it("lets anyone take the first badge and any non-badge item", () => {
    expect(ladderBlock(shrimp, new Set())).toBeNull();
    expect(ladderBlock(neon, new Set())).toBeNull();
  });
  it("needs the previous badge", () => {
    expect(ladderBlock(fish, new Set())).toBe("ocean-shrimp");
    expect(ladderBlock(fish, new Set(["ocean-shrimp"]))).toBeNull();
  });
});
