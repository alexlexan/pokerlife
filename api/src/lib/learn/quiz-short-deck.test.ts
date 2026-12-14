// api/src/lib/learn/quiz-short-deck.test.ts — the short deck «Кто выиграл?» pool (quiz-deals-short-deck.ts).
import { describe, it, expect } from "vitest";
import { SHORT_DECK_DEALS } from "./quiz-deals-short-deck";
import { bestHand, compareHands, parseCard, SHORT_DECK_RULES, type HandRules } from "./hands";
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

// Worked out by hand from quiz-deals-short-deck.ts (flush above full house, A-6-7-8-9 the lowest straight), not with the evaluator:
// [winner, the winner's category].
const GOLDEN: Record<string, [QuizAnswer, QuizCategory]> = {
  sd01: [1, "trips"], sd02: [1, "flush"], sd03: [0, "full_house"], sd04: [0, "straight"],
  sd05: [2, "quads"], sd06: [2, "pair"], sd07: [0, "flush"], sd08: [1, "two_pair"],
  sd09: [2, "trips"], sd10: [0, "straight"], sd11: [1, "full_house"], sd12: [2, "trips"],
  sd13: [0, "flush"], sd14: [2, "straight"], sd15: [1, "straight"], sd16: [1, "flush"],
  sd17: [2, "straight"], sd18: [0, "straight"], sd19: ["split", "straight"], sd20: [0, "straight"],
  sd21: [2, "flush"], sd22: ["split", "high_card"], sd23: [1, "flush"], sd24: ["split", "straight"],
  sd25: [1, "flush"], sd26: [2, "straight"], sd27: ["split", "straight"], sd28: [2, "quads"],
  sd29: [0, "straight"], sd30: ["split", "flush"], sd31: [2, "flush"], sd32: [0, "straight_flush"],
  sd33: [1, "flush"], sd34: [0, "two_pair"], sd35: [1, "flush"], sd36: [0, "flush"],
};

describe("Short deck quiz pool", () => {
  it("has ≥ 36 deals with unique sd-ids", () => {
    expect(SHORT_DECK_DEALS.length).toBeGreaterThanOrEqual(36);
    expect(new Set(SHORT_DECK_DEALS.map((d) => d.id)).size).toBe(SHORT_DECK_DEALS.length);
    for (const d of SHORT_DECK_DEALS) expect(d.id).toMatch(/^sd\d\d$/);
  });
  it.each(SHORT_DECK_DEALS.map((d) => [d.id, d] as const))("%s: 5 on the board, 2 in each hand, valid cards, none twice", (_id, d) => {
    expect(d.board).toHaveLength(5);
    for (const p of d.players) expect(p.cards).toHaveLength(2);
    const all = [...d.board, ...d.players.flatMap((p) => p.cards)];
    expect(all.every((c) => /^[2-9TJQKA][shdc]$/.test(c))).toBe(true);
    expect(new Set(all).size).toBe(all.length);
  });
  it("12 easy, 12 medium, 12 hard; ≥ 4 splits, none easy", () => {
    for (const level of ["easy", "medium", "hard"]) expect(SHORT_DECK_DEALS.filter((d) => d.level === level)).toHaveLength(12);
    const splits = SHORT_DECK_DEALS.filter((d) => answerOf(d, "short-deck") === "split");
    expect(splits.length).toBeGreaterThanOrEqual(4);
    expect(splits.every((d) => d.level !== "easy")).toBe(true);
  });
  it("only cards 6 and up", () => {
    for (const d of SHORT_DECK_DEALS) for (const c of [...d.board, ...d.players.flatMap((p) => p.cards)])
      expect("6789TJQKA").toContain(c[0]);
  });
  it("no deal is decided by straight vs trips (rules differ between rooms)", () => {
    const tripsUp: HandRules = { ...SHORT_DECK_RULES, order: ["high_card", "pair", "two_pair", "straight", "trips", "full_house", "flush", "quads", "straight_flush"] };
    const winnersOf = (d: (typeof SHORT_DECK_DEALS)[number], rules: HandRules) => {
      const hands = d.players.map((p) => bestHand([...p.cards, ...d.board].map(parseCard), rules));
      let best = 0;
      for (let i = 1; i < hands.length; i++) if (compareHands(hands[i], hands[best], rules) > 0) best = i;
      return hands.flatMap((h, i) => (compareHands(h, hands[best], rules) === 0 ? [i] : []));
    };
    for (const d of SHORT_DECK_DEALS) expect(winnersOf(d, tripsUp), d.id).toEqual(winnersOf(d, SHORT_DECK_RULES));
  });
  it("the golden table covers every deal", () => {
    expect(Object.keys(GOLDEN).sort()).toEqual(SHORT_DECK_DEALS.map((d) => d.id).sort());
  });
  it.each(SHORT_DECK_DEALS.map((d) => [d.id, d] as const))("%s: winner and category match the hand-worked table", (id, d) => {
    const [answer, category] = GOLDEN[id];
    expect(answerOf(d, "short-deck")).toBe(answer);
    const dto = toDto(d, "short-deck");
    expect(dto.players[dto.winners[0]].best.category).toBe(category);
  });
});

describe("Short deck pickQuiz / verifyQuiz", () => {
  const runs = Array.from({ length: 200 }, (_, i) => pickQuiz(seeded(i + 1), "short-deck"));
  it("10 distinct base deals, 3 easy / 4 medium / 3 hard in order, 1–2 splits, each seat wins ≥ 2", () => {
    for (const q of runs) {
      expect(q).toHaveLength(10);
      expect(new Set(q.map((d) => d.id.split("-")[0])).size).toBe(10);
      expect(q.map((d) => parseDealId(d.id, "short-deck")!.base.level))
        .toEqual([...Array(3).fill("easy"), ...Array(4).fill("medium"), ...Array(3).fill("hard")]);
      const splits = q.filter((d) => d.answer === "split").length;
      expect(splits).toBeGreaterThanOrEqual(1);
      expect(splits).toBeLessThanOrEqual(2);
      for (const seat of [0, 1, 2]) expect(q.filter((d) => d.answer === seat).length).toBeGreaterThanOrEqual(2);
    }
  });
  it("verifyQuiz accepts 10 right answers and rejects them as another game", () => {
    const right = pickQuiz(seeded(7), "short-deck").map((d) => ({ id: d.id, answer: d.answer }));
    expect(verifyQuiz(right, "short-deck")).toBe(true);
    for (const g of ["holdem", "omaha", "razz"] as const) expect(verifyQuiz(right, g)).toBe(false);
  });
});
