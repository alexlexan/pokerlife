// api/src/lib/learn/quiz-omaha.test.ts — the Omaha «Кто выиграл?» pool (quiz-deals-omaha.ts).
import { describe, it, expect } from "vitest";
import { OMAHA_DEALS } from "./quiz-deals-omaha";
import { answerOf, parseDealId, pickQuiz, toDto, verifyQuiz, type QuizAnswer } from "./quiz";
import type { QuizCategory } from "./quiz-games";

/** A seeded PRNG (mulberry32), so runs are reproducible. */
function seeded(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Worked out by hand from quiz-deals-omaha.ts (two from the hand, three from the board), not with the evaluator:
// [winner, the winner's category].
const GOLDEN: Record<string, [QuizAnswer, QuizCategory]> = {
  om01: [1, "trips"], om02: [2, "flush"], om03: [0, "straight"], om04: [2, "full_house"],
  om05: [1, "trips"], om06: [0, "flush"], om07: [2, "straight"], om08: [1, "full_house"],
  om09: [1, "two_pair"], om10: [0, "quads"], om11: [2, "flush"], om12: [0, "straight"],
  om13: [1, "two_pair"], om14: [0, "trips"], om15: [1, "pair"], om16: [2, "pair"],
  om17: [2, "flush"], om18: [2, "straight"], om19: ["split", "straight"], om20: [0, "flush"],
  om21: [1, "two_pair"], om22: [0, "two_pair"], om23: ["split", "two_pair"], om24: [0, "flush"],
  om25: [1, "trips"], om26: [0, "flush"], om27: [0, "trips"], om28: [2, "full_house"],
  om29: ["split", "straight"], om30: [2, "flush"], om31: [0, "full_house"], om32: ["split", "full_house"],
  om33: [2, "straight"], om34: [0, "full_house"], om35: ["split", "two_pair"], om36: [1, "straight"],
};

describe("Omaha quiz pool", () => {
  it("has ≥ 36 deals with unique om-ids", () => {
    expect(OMAHA_DEALS.length).toBeGreaterThanOrEqual(36);
    expect(new Set(OMAHA_DEALS.map((d) => d.id)).size).toBe(OMAHA_DEALS.length);
    for (const d of OMAHA_DEALS) expect(d.id).toMatch(/^om\d\d$/);
  });
  it.each(OMAHA_DEALS.map((d) => [d.id, d] as const))("%s: 5 on the board, 4 in each hand, valid cards, none twice", (_id, d) => {
    expect(d.board).toHaveLength(5);
    for (const p of d.players) expect(p.cards).toHaveLength(4);
    const all = [...d.board, ...d.players.flatMap((p) => p.cards)];
    expect(all.every((c) => /^[2-9TJQKA][shdc]$/.test(c))).toBe(true);
    expect(new Set(all).size).toBe(all.length);
  });
  it("12 easy, 12 medium, 12 hard; ≥ 4 splits, none easy", () => {
    for (const level of ["easy", "medium", "hard"]) expect(OMAHA_DEALS.filter((d) => d.level === level)).toHaveLength(12);
    const splits = OMAHA_DEALS.filter((d) => answerOf(d, "omaha") === "split");
    expect(splits.length).toBeGreaterThanOrEqual(4);
    expect(splits.every((d) => d.level !== "easy")).toBe(true);
  });
  it("the golden table covers every deal", () => {
    expect(Object.keys(GOLDEN).sort()).toEqual(OMAHA_DEALS.map((d) => d.id).sort());
  });
  it.each(OMAHA_DEALS.map((d) => [d.id, d] as const))("%s: winner and category match the hand-worked table", (id, d) => {
    const [answer, category] = GOLDEN[id];
    expect(answerOf(d, "omaha")).toBe(answer);
    const dto = toDto(d, "omaha");
    expect(dto.players[dto.winners[0]].best.category).toBe(category);
  });
});

describe("Omaha pickQuiz / verifyQuiz", () => {
  const runs = Array.from({ length: 200 }, (_, i) => pickQuiz(seeded(i + 1), "omaha"));
  it("10 distinct base deals, 3 easy / 4 medium / 3 hard in order, 1–2 splits, each seat wins ≥ 2", () => {
    for (const q of runs) {
      expect(q).toHaveLength(10);
      expect(new Set(q.map((d) => d.id.split("-")[0])).size).toBe(10);
      expect(q.map((d) => parseDealId(d.id, "omaha")!.base.level))
        .toEqual([...Array(3).fill("easy"), ...Array(4).fill("medium"), ...Array(3).fill("hard")]);
      const splits = q.filter((d) => d.answer === "split").length;
      expect(splits).toBeGreaterThanOrEqual(1);
      expect(splits).toBeLessThanOrEqual(2);
      for (const seat of [0, 1, 2]) expect(q.filter((d) => d.answer === seat).length).toBeGreaterThanOrEqual(2);
    }
  });
  it("verifyQuiz accepts 10 right answers and rejects them as another game", () => {
    const right = pickQuiz(seeded(7), "omaha").map((d) => ({ id: d.id, answer: d.answer }));
    expect(verifyQuiz(right, "omaha")).toBe(true);
    for (const g of ["holdem", "short-deck", "razz"] as const) expect(verifyQuiz(right, g)).toBe(false);
  });
});
