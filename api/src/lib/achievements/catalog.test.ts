import { describe, it, expect } from "vitest";
import { ACHIEVEMENTS, COUNTED, QUEST_KEYS, SECTIONS, TOTAL_POINTS, achievementByKey, maxTier } from "./catalog";
import { achievementDto, catalogDto } from "./dto";

describe("achievements catalog", () => {
  it("has the 27 entries of the design (21 of 5a, 6 quests), design numbering", () => {
    expect(ACHIEVEMENTS).toHaveLength(27);
    expect(ACHIEVEMENTS.map((a) => a.number)).toEqual(Array.from({ length: 27 }, (_, i) => i + 1));
    expect(new Set(ACHIEVEMENTS.map((a) => a.key)).size).toBe(27);
    expect(COUNTED).toHaveLength(27);
  });
  it("keeps the design's thresholds and points", () => {
    const tiers = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.key, a.tiers.map((t) => [t.threshold, t.points])]));
    expect(tiers).toEqual({
      "first-stake": [[1, 20]], bullseye: [[10, 40], [50, 100], [200, 300]], sniper: [[3, 40], [5, 120], [10, 400]],
      "against-crowd": [[1, 80]], "big-stake": [[1, 60]], "whole-festival": [[1, 100]],
      "month-champion": [[1, 40], [2, 100], [3, 300]], "whole-season": [[5, 120]],
      regular: [[7, 20], [30, 80], [100, 300]], "early-bird": [[5, 30]], "night-session": [[1, 10]], anniversary: [[1, 200]],
      "quiz-master": [[1, 20]], "all-rules": [[3, 10], [10, 20], [20, 40]], glossary: [[20, 10], [100, 30]], "mix-player": [[3, 80]],
      "first-word": [[1, 10]], soul: [[10, 20], [100, 80], [1000, 240]], recruiter: [[1, 40], [5, 160], [20, 500]],
      fan: [[10, 20]], insider: [[3, 30]], bughunter: [[1, 60], [5, 200]],
      reader: [[20, 10], [100, 20], [500, 40]], viewer: [[5, 10], [25, 30]], "fan-live": [[1, 20]],
      "first-1000": [[1, 60]], "run-good": [[1, 200]],
    });
    expect(TOTAL_POINTS).toBe(4420);
  });
  it("orders sections as the design and keeps catalog order inside them", () => {
    expect(SECTIONS).toEqual(["PREDICTIONS", "REGULARITY", "LEARNING", "COMMUNITY", "SITE", "SPECIAL"]);
    const order = ACHIEVEMENTS.map((a) => SECTIONS.indexOf(a.section));
    expect(order).toEqual([...order].sort((x, y) => x - y));
  });
  it("six quests behind «Взять», none soon («Микс-игрок» counts quizzes passed)", () => {
    expect(QUEST_KEYS).toEqual(["night-session", "all-rules", "glossary", "reader", "viewer", "fan-live"]);
    expect(ACHIEVEMENTS.filter((a) => a.soon).map((a) => a.key)).toEqual([]);
    expect(COUNTED.map((a) => a.key)).toContain("mix-player");
    expect(achievementByKey("mix-player")).toMatchObject({
      description: "Пройди без ошибок квизы по трём разным играм",
      descriptionEn: "Get a perfect score on quizzes for three different games",
    });
    expect(ACHIEVEMENTS.filter((a) => a.section === "SITE").map((a) => a.key)).toEqual(["reader", "viewer", "fan-live"]);
    expect(Object.fromEntries(ACHIEVEMENTS.filter((a) => a.quest).map((a) => [a.key, a.icon]))).toEqual({
      "night-session": "owl", "all-rules": "books", glossary: "magnifying-glass-tilted-left",
      reader: "newspaper", viewer: "television", "fan-live": "popcorn",
    });
  });
  it("a daily cap on every quest, and only on quests (owner amendment)", () => {
    expect(Object.fromEntries(ACHIEVEMENTS.filter((a) => a.dailyCap !== undefined).map((a) => [a.key, a.dailyCap]))).toEqual({
      "night-session": 1, "all-rules": 10, glossary: 40, reader: 30, viewer: 6, "fan-live": 3,
    });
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
    expect(achievementByKey("goat")).toBeUndefined();
    expect(achievementByKey("soul")?.number).toBe(18);
    expect(achievementByKey("night-session")?.number).toBe(11);
    expect(maxTier(achievementByKey("bughunter")!)).toBe(2);
  });
});

describe("tier texts for notices", () => {
  it("every tier says what was done, in both languages", () => {
    for (const a of ACHIEVEMENTS) {
      for (const [i, t] of a.tiers.entries()) {
        expect(t.done.trim(), `${a.key} tier ${i + 1} done`).not.toBe("");
        expect(t.doneEn.trim(), `${a.key} tier ${i + 1} doneEn`).not.toBe("");
      }
    }
  });
  it("the texts go out only in the unseen list: the public catalog (secret ones too) never has them", () => {
    for (const item of catalogDto().items) {
      for (const tier of item.tiers) {
        expect(Object.keys(tier)).not.toContain("done");
        expect(Object.keys(tier)).not.toContain("doneEn");
      }
    }
    expect(Object.keys(achievementDto(achievementByKey("run-good")!, true).tiers[0])).not.toContain("done");
  });
});
