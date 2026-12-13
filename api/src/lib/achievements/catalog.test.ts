import { describe, it, expect } from "vitest";
import { ACHIEVEMENTS, SECTIONS, TOTAL_POINTS, achievementByKey, maxTier } from "./catalog";

describe("achievements catalog", () => {
  it("has the 20 achievements of part 5a, design numbering", () => {
    expect(ACHIEVEMENTS).toHaveLength(20);
    expect(ACHIEVEMENTS.map((a) => a.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 17, 18, 19, 20, 21, 22, 26, 27]);
    expect(new Set(ACHIEVEMENTS.map((a) => a.key)).size).toBe(20);
  });
  it("keeps the design's thresholds and points", () => {
    const tiers = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.key, a.tiers.map((t) => [t.threshold, t.points])]));
    expect(tiers).toEqual({
      "first-stake": [[1, 20]], bullseye: [[10, 40], [50, 100], [200, 300]], sniper: [[3, 40], [5, 120], [10, 400]],
      "against-crowd": [[1, 80]], "big-stake": [[1, 60]], "whole-festival": [[1, 100]],
      "month-champion": [[1, 40], [2, 100], [3, 300]], "whole-season": [[5, 120]],
      regular: [[7, 20], [30, 80], [100, 300]], "early-bird": [[5, 30]], anniversary: [[1, 200]], "quiz-master": [[1, 20]],
      "first-word": [[1, 10]], soul: [[10, 20], [100, 80], [1000, 240]], recruiter: [[1, 40], [5, 160], [20, 500]],
      fan: [[10, 20]], insider: [[3, 30]], bughunter: [[1, 60], [5, 200]], "first-1000": [[1, 60]], "run-good": [[1, 200]],
    });
    expect(TOTAL_POINTS).toBe(4090);
  });
  it("orders sections as the design and keeps catalog order inside them", () => {
    expect(SECTIONS).toEqual(["PREDICTIONS", "REGULARITY", "LEARNING", "COMMUNITY", "SPECIAL"]);
    const order = ACHIEVEMENTS.map((a) => SECTIONS.indexOf(a.section));
    expect(order).toEqual([...order].sort((x, y) => x - y));
  });
  it("tiers rise; labels only on month-champion; one secret", () => {
    for (const a of ACHIEVEMENTS) {
      expect(a.tiers.map((t) => t.threshold)).toEqual([...a.tiers.map((t) => t.threshold)].sort((x, y) => x - y));
    }
    expect(ACHIEVEMENTS.filter((a) => a.tiers.some((t) => t.label)).map((a) => a.key)).toEqual(["month-champion"]);
    expect(ACHIEVEMENTS.filter((a) => a.secret).map((a) => a.key)).toEqual(["run-good"]);
    expect(ACHIEVEMENTS.filter((a) => a.rarity === "special").map((a) => a.number)).toEqual([7, 26, 27]);
  });
  it("looks up by key", () => {
    expect(achievementByKey("goat")).toBeUndefined(); // not in 5a (owner amendment)
    expect(achievementByKey("soul")?.number).toBe(18);
    expect(achievementByKey("night-session")).toBeUndefined(); // part 5b: not in the catalog
    expect(maxTier(achievementByKey("bughunter")!)).toBe(2);
  });
});
