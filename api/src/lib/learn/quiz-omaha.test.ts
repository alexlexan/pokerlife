// api/src/lib/learn/quiz-omaha.test.ts — the Omaha «Кто выиграл?» pool (quiz-deals-omaha.ts).
import { describe, it, expect } from "vitest";
import { OMAHA_DEALS } from "./quiz-deals-omaha";
import { answerOf, parseDealId, pickQuiz, toDto, verifyQuiz, type QuizAnswer } from "./quiz";
import { GAMES, type QuizCategory } from "./quiz-games";
import { bestHand, compareHands, parseCard, type Card, type Hand } from "./hands";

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
  om17: [1, "flush"], om18: [2, "straight"], om19: ["split", "straight"], om20: [0, "straight"],
  om21: [1, "two_pair"], om22: [2, "two_pair"], om23: ["split", "two_pair"], om24: [0, "flush"],
  om25: [1, "trips"], om26: [0, "flush"], om27: [0, "full_house"], om28: [2, "full_house"],
  om29: ["split", "trips"], om30: [2, "flush"], om31: [0, "full_house"], om32: ["split", "full_house"],
  om33: [2, "straight"], om34: [1, "full_house"], om35: ["split", "two_pair"], om36: [1, "straight"],
};

/** The hold'em reading of an Omaha deal: the best five of all nine cards, any mix of hand and board. */
function holdemReading(d: (typeof OMAHA_DEALS)[number]): number[] {
  const best = (cards: Card[]): Hand => {
    let b: Hand | null = null;
    for (let a = 0; a < 9; a++) for (let c = a + 1; c < 9; c++) for (let e = c + 1; e < 9; e++) for (let f = e + 1; f < 9; f++)
      for (let g = f + 1; g < 9; g++) {
        const h = bestHand([cards[a], cards[c], cards[e], cards[f], cards[g]]);
        if (!b || compareHands(h, b) > 0) b = h;
      }
    return b!;
  };
  const hands = d.players.map((p) => best([...p.cards, ...d.board].map(parseCard)));
  const top = hands.reduce((x, y) => (compareHands(y, x) > 0 ? y : x));
  return hands.flatMap((h, i) => (compareHands(h, top) === 0 ? [i] : []));
}

describe("Omaha quiz pool", () => {
  it("has ≥ 36 deals with unique om-ids", () => {
    expect(OMAHA_DEALS.length).toBeGreaterThanOrEqual(36);
    expect(new Set(OMAHA_DEALS.map((d) => d.id)).size).toBe(OMAHA_DEALS.length);
    for (const d of OMAHA_DEALS) expect(d.id).toMatch(/^om\d\d$/);
  });
  it("12 easy, 12 medium, 12 hard; ≥ 4 splits, none easy", () => {
    for (const level of ["easy", "medium", "hard"]) expect(OMAHA_DEALS.filter((d) => d.level === level)).toHaveLength(12);
    const splits = OMAHA_DEALS.filter((d) => answerOf(d, "omaha") === "split");
    expect(splits.length).toBeGreaterThanOrEqual(4);
    expect(splits.every((d) => d.level !== "easy")).toBe(true);
  });
  it("in ≥ 14 of the 24 medium/hard deals the Omaha rule decides: the hold'em reading picks other winners", () => {
    const decides = OMAHA_DEALS.filter((d) => d.level !== "easy")
      .filter((d) => GAMES.omaha.grade(d).steps[0].winners.join() !== holdemReading(d).join());
    expect(decides.length).toBeGreaterThanOrEqual(14);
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
