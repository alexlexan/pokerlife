import { describe, it, expect } from "vitest";
import { achievementByKey } from "./catalog";
import { earnedIn, medalOf, pickShowcase } from "./medal";

const a = (k: string) => achievementByKey(k)!;

describe("medalOf", () => {
  it("locked, bronze, silver, gold, special", () => {
    expect(medalOf(a("bullseye"), 0)).toBe("locked");
    expect([1, 2, 3].map((t) => medalOf(a("bullseye"), t))).toEqual(["bronze", "silver", "gold"]);
    expect([1, 2].map((t) => medalOf(a("bughunter"), t))).toEqual(["silver", "gold"]);
    expect(medalOf(a("first-word"), 1)).toBe("gold");
    expect(medalOf(a("first-1000"), 1)).toBe("special");
  });
});

describe("pickShowcase", () => {
  it("special first, then gold, then by points earned, then number; at most 3", () => {
    expect(earnedIn(a("sniper"), 2)).toBe(160);
    expect(pickShowcase([
      { key: "first-word", tier: 1 }, { key: "bullseye", tier: 2 }, { key: "regular", tier: 3 },
      { key: "first-1000", tier: 1 }, { key: "fan", tier: 0 }, { key: "night-session", tier: 1 },
    ])).toEqual(["first-1000", "regular", "first-word"]);
  });
});
