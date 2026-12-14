// api/src/lib/learn/quiz.test.ts
import { describe, it, expect } from "vitest";
import { QUIZ_DEALS } from "./quiz-deals";
import { answerOf, answersOf, dealId, evaluate, parseDealId, pickQuiz, reasonOf, toDto, transformDeal, verifyQuiz, LEVEL_MIX, QUIZ_SIZE, type DealTransform, type QuizAnswer } from "./quiz";
import { compareHands, displayCategory, type DisplayCategory } from "./hands";

/** A seeded PRNG (mulberry32), so runs are reproducible. */
function seeded(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Worked out by hand from quiz-deals.ts, not with the evaluator: [winner, winning category, decisive detail].
const GOLDEN: Record<string, [QuizAnswer, DisplayCategory, string]> = {
  d01: [2, "trips", "set of nines beats two pairs of kings"],
  d02: [0, "pair", "queens, ace kicker vs jack"],
  d03: [0, "pair", "aces, king kicker vs queen"],
  d04: [0, "pair", "jacks, ace kicker"],
  d05: [1, "pair", "board deuces, A-K-T vs A-Q-T"],
  d06: ["split", "royal_flush", "royal on the board"],
  d07: ["split", "two_pair", "AA88 + K for players 0 and 2; player 1 plays AA88 + 5"],
  d08: ["split", "straight", "broadway on the board"],
  d09: ["split", "high_card", "A-K-Q-9-6 for players 1 and 2"],
  d10: ["split", "full_house", "888KK for players 1 and 2; player 0 has 88822"],
  d11: ["split", "full_house", "333KK for players 1 and 2; player 0 has 33399"],
  d12: [0, "flush", "ace-high heart flush vs 9-high straight"],
  d13: [0, "flush", "queen-high spade flush vs queen-high straight"],
  d14: [0, "flush", "heart flush vs ten-high straight"],
  d15: [2, "two_pair", "KK77 vs QQ77"],
  d16: [2, "two_pair", "KK66 on board, ace kicker beats 5 and 4"],
  d17: [0, "two_pair", "QQ99 vs QQ66: second pair"],
  d18: [1, "two_pair", "JJ55, ace kicker vs king"],
  d19: [0, "full_house", "888KK vs 444KK"],
  d20: [0, "full_house", "QQQ55 vs 999QQ"],
  d21: [1, "straight", "wheel beats trip kings"],
  d22: [2, "straight", "broadway beats trip aces"],
  d23: [1, "straight", "wheel beats two pair"],
  d24: [0, "two_pair", "KK77 vs a pair of sevens"],
  d25: [1, "straight", "ten-high straight vs AA66"],
  d26: [2, "flush", "A-Q-8-5-4 vs A-J-9-8-5: second card"],
  d27: [0, "flush", "A-K-9-6-5 vs K-Q-J-9-6: top card"],
  d28: [1, "quads", "four nines"],
  d29: [2, "straight", "nine-high straight"],
  d30: [1, "high_card", "A-K-Q vs A-K-J: kicker"],
  d31: [0, "pair", "queens vs nines vs eights"],
  d32: [1, "royal_flush", "royal flush vs trip aces"],
  d33: [1, "trips", "888KJ vs KK88Q"],
  d34: [0, "flush", "ace-high heart flush vs J-high straight and a set of jacks"],
  d35: [0, "full_house", "QQQ66 vs QQ66A"],
  d36: [0, "straight", "six-high straight (2-6) vs trip aces"],
  d37: [0, "quads", "four sevens vs KKK77"],
  d38: [0, "straight_flush", "K-high straight flush in hearts vs ace-high flush"],
  d39: [2, "pair", "queens vs eights"],
  d40: [1, "full_house", "99966 vs JJ66"],
  d41: [0, "flush", "king-high club flush vs trip aces"],
  d42: [1, "full_house", "555KK vs AAKK"],
  d43: [0, "pair", "all three pair tens: king kicker vs queen"],
  d44: [0, "two_pair", "AA77 vs AA44: second pair"],
  d45: [2, "full_house", "TTTAA vs TTT88: the pair"],
  d46: [0, "flush", "A-Q-9-4-2 vs K-Q-9-4-2: top card"],
  d47: [1, "straight", "jack-high vs ten-high vs nine-high"],
  d48: [0, "two_pair", "KK88 vs QQ88: top pair"],
  d49: [0, "two_pair", "JJ55 vs 9955: top pair"],
  d50: [0, "trips", "777AK vs 777KQ: kicker"],
  d51: ["split", "straight", "broadway for players 0 and 1; player 2 has K-high"],
  d52: ["split", "two_pair", "AAKKQ on the board for all three"],
  d53: [2, "straight", "7-high vs 6-high vs wheel"],
  d54: [1, "pair", "pair of deuces beats ace-high"],
  d55: [1, "two_pair", "QQ88 on board, ace kicker; player 0's fives are counterfeited"],
  d56: ["split", "pair", "44AT9 for players 0 and 1; player 2 has 44KQT"],
  d57: [1, "flush", "flush on the board, the ace of spades makes it ace-high"],
  d58: [0, "straight", "ten-high straight over the board's nine-high"],
  d59: [1, "full_house", "KKK66 vs 666KK vs 222KK"],
  d60: [1, "high_card", "A-K-T-7-5 vs A-K-T-7-4: fifth card"],
};

describe("quiz pool", () => {
  it("has ≥ 60 deals with unique ids", () => {
    expect(QUIZ_DEALS.length).toBeGreaterThanOrEqual(60);
    expect(new Set(QUIZ_DEALS.map((d) => d.id)).size).toBe(QUIZ_DEALS.length);
  });
  it.each(QUIZ_DEALS.map((d) => [d.id, d] as const))("%s: valid cards, no duplicates, distinct seats, D/SB/BB", (_id, d) => {
    const all = [...d.board, ...d.players.flatMap((p) => p.cards)];
    expect(all.every((c) => /^[2-9TJQKA][shdc]$/.test(c))).toBe(true);
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(d.players.map((p) => p.seat)).size).toBe(3);
    expect(d.players.map((p) => p.marker).sort()).toEqual(["BB", "D", "SB"]);
  });
  it("every level has enough solo deals for a run, and splits are never easy", () => {
    for (const [level, count] of LEVEL_MIX)
      expect(QUIZ_DEALS.filter((d) => d.level === level && answerOf(d) !== "split").length).toBeGreaterThanOrEqual(count + 5);
    expect(QUIZ_DEALS.filter((d) => answerOf(d) === "split").every((d) => d.level !== "easy")).toBe(true);
    expect(QUIZ_DEALS.filter((d) => answerOf(d) === "split").length).toBeGreaterThanOrEqual(6);
  });
  it("the golden table covers every deal", () => {
    expect(Object.keys(GOLDEN).sort()).toEqual(QUIZ_DEALS.map((d) => d.id).sort());
  });
  it.each(QUIZ_DEALS.map((d) => [d.id, d] as const))("%s: winner and category match the hand-worked table", (id, d) => {
    const [answer, category] = GOLDEN[id];
    expect(answerOf(d)).toBe(answer);
    const dto = toDto(d);
    expect(dto.players[dto.winners[0]].best.category).toBe(category);
  });
});

describe("reasons", () => {
  const reason = (id: string) => reasonOf(QUIZ_DEALS.find((d) => d.id === id)!);
  it("higher category", () => expect(reason("d01")).toEqual({ kind: "category", win: "trips", lose: "pair" }));
  it("same category, kicker named", () =>
    expect(reason("d02")).toEqual({ kind: "rank", category: "pair", part: "kicker", win: "A", lose: "J", pos: 2, shared: 3 }));
  it("two pair: second pair", () =>
    expect(reason("d17")).toEqual({ kind: "rank", category: "two_pair", part: "second_pair", win: "9", lose: "6", pos: 2, shared: 2 }));
  it("two pair: kicker when the board pairs both", () =>
    expect(reason("d16")).toEqual({ kind: "rank", category: "two_pair", part: "kicker", win: "A", lose: "5", pos: 3, shared: 3 }));
  it("full house by trips rank", () =>
    expect(reason("d20")).toEqual({ kind: "rank", category: "full_house", part: "fh_trips", win: "Q", lose: "9", pos: 1, shared: 2 }));
  it("flush by top card, and by a lower card", () => {
    expect(reason("d27")).toEqual({ kind: "rank", category: "flush", part: "top", win: "A", lose: "K", pos: 1, shared: 2 });
    expect(reason("d26")).toEqual({ kind: "rank", category: "flush", part: "card", win: "Q", lose: "J", pos: 2, shared: 2 });
  });
  it("board plays / same five", () => {
    expect(reason("d08")).toEqual({ kind: "board", category: "straight" });
    expect(reason("d06")).toEqual({ kind: "board", category: "royal_flush" });
    expect(reason("d09")).toEqual({ kind: "same", category: "high_card", shared: 2 });
    expect(reason("d52")).toEqual({ kind: "board", category: "two_pair" });
  });
  it("all three share the category", () => {
    expect(reason("d43")).toEqual({ kind: "rank", category: "pair", part: "kicker", win: "K", lose: "Q", pos: 2, shared: 3 });
    expect(reason("d59")).toEqual({ kind: "rank", category: "full_house", part: "fh_trips", win: "K", lose: "6", pos: 1, shared: 3 });
    expect(reason("d60")).toEqual({ kind: "rank", category: "high_card", part: "kicker", win: "5", lose: "4", pos: 5, shared: 3 });
  });
  it("the winner's five are listed in reading order", () => {
    const dto = toDto(QUIZ_DEALS.find((d) => d.id === "d33")!);
    expect(dto.players[1].best.cards.map((c) => c[0]).join("")).toBe("888KJ");
    expect(dto.players[0].best.cards.map((c) => c[0]).join("")).toBe("KK88Q");
  });
  it("royal flush is its own label", () => {
    expect(reason("d32")).toEqual({ kind: "category", win: "royal_flush", lose: "trips" });
    const h = evaluate(QUIZ_DEALS.find((d) => d.id === "d32")!)[1];
    expect(displayCategory(h)).toBe("royal_flush");
  });
});

describe("transformDeal", () => {
  const t: DealTransform = { perm: [2, 0, 1], suits: "hcsd" };
  it.each(QUIZ_DEALS.map((d) => [d.id, d] as const))("%s: the same base hand wins, with the same strength", (_id, d) => {
    const x = transformDeal(d, t);
    const base = evaluate(d), moved = evaluate(x);
    // player k now holds base hand perm[k]
    for (let k = 0; k < 3; k++) expect(compareHands(moved[k], base[t.perm[k]])).toBe(0);
    const a = answerOf(d);
    expect(answerOf(x)).toBe(a === "split" ? "split" : t.perm.indexOf(a as number));
    expect(new Set([...x.board, ...x.players.flatMap((p) => p.cards)]).size).toBe(11);
  });
  it("ids round-trip; malformed ids are rejected", () => {
    const d = QUIZ_DEALS[6];
    expect(parseDealId(dealId(d.id, t))).toEqual({ base: d, t });
    for (const bad of [d.id, "d07","d07-011-hcsd", "d07-201-hhsd", "d07-201", "nope-012-shdc", "d07-012-shdc-x", "d07-012-shdx"])
      expect(parseDealId(bad)).toBeNull();
  });
});

describe("pickQuiz", () => {
  const runs = Array.from({ length: 300 }, (_, i) => pickQuiz(seeded(i + 1)));
  const level = (id: string) => parseDealId(id)!.base.level;
  it("returns QUIZ_SIZE deals from distinct base deals (no base deal twice in a run)", () => {
    for (const q of [...runs, pickQuiz(() => 0), pickQuiz(() => 0.999), pickQuiz(() => 0.3)]) {
      expect(q).toHaveLength(QUIZ_SIZE);
      expect(new Set(q.map((d) => d.id.split("-")[0])).size).toBe(QUIZ_SIZE);
    }
  });
  it("opens on an easy solo deal and ramps up: 3 easy, 4 medium, 3 hard in that order", () => {
    const rank = { easy: 0, medium: 1, hard: 2 } as const;
    for (const q of runs) {
      const levels = q.map((d) => level(d.id));
      expect(levels).toEqual(LEVEL_MIX.flatMap(([l, n]) => Array<string>(n).fill(l)));
      expect(levels.map((l) => rank[l])).toEqual([...levels.map((l) => rank[l])].sort());
      expect(q[0].answer).not.toBe("split");
    }
  });
  it("the first deal varies between runs", () => {
    expect(new Set(runs.map((q) => q[0].id.split("-")[0])).size).toBeGreaterThan(8);
  });
  it("every run has 1–2 splits and each seat wins at least twice", () => {
    for (const q of runs) {
      const splits = q.filter((d) => d.answer === "split").length;
      expect(splits).toBeGreaterThanOrEqual(1);
      expect(splits).toBeLessThanOrEqual(2);
      for (const seat of [0, 1, 2]) expect(q.filter((d) => d.answer === seat).length).toBeGreaterThanOrEqual(2);
    }
  });
  it("answers match a regrade of the rebuilt deal, and verify", () => {
    for (const q of runs.slice(0, 30)) {
      for (const d of q) {
        const p = parseDealId(d.id)!;
        expect(answerOf(transformDeal(p.base, p.t))).toBe(d.answer);
      }
      expect(verifyQuiz(q.map((d) => ({ id: d.id, answer: d.answer })))).toBe(true);
    }
  });
});

describe("verifyQuiz", () => {
  it("answersOf: one step per deal for hold'em; verifyQuiz takes single answers and arrays alike", () => {
    expect(answersOf(QUIZ_DEALS[0])).toEqual([answerOf(QUIZ_DEALS[0])]);
    const q = pickQuiz(Math.random, "holdem");
    expect(q.every((d) => d.steps.length === 1 && d.steps[0].key === "pot" && d.steps[0].answer === d.answer)).toBe(true);
    expect(verifyQuiz(q.map((d) => ({ id: d.id, answer: d.answer })))).toBe(true);
    expect(verifyQuiz(q.map((d) => ({ id: d.id, answer: [d.answer] })))).toBe(true);
    expect(verifyQuiz(q.map((d) => ({ id: d.id, answer: [d.answer, "none"] })))).toBe(false); // a step too many
    expect(verifyQuiz(q.map((d) => ({ id: d.id, answer: [] })))).toBe(false); // no step at all
  });
  const ten = pickQuiz(seeded(42));
  const right = ten.map((d) => ({ id: d.id, answer: d.answer }));
  it("accepts 10 correct", () => expect(verifyQuiz(right)).toBe(true));
  it("rejects bare base ids: only ids in the issued form count", () => {
    expect(verifyQuiz(QUIZ_DEALS.slice(0, 10).map((d) => ({ id: d.id, answer: answerOf(d) })))).toBe(false);
    // one bare id among nine issued ones is enough to reject the set
    const p = parseDealId(right[0].id)!;
    const bare = transformDeal(p.base, { perm: [0, 1, 2], suits: "shdc" });
    expect(answerOf(bare)).toBe(answerOf(p.base));
    expect(verifyQuiz([{ id: p.base.id, answer: answerOf(p.base) }, ...right.slice(1)])).toBe(false);
  });
  it("rejects one wrong", () => {
    const wrong = right.map((a, i) => (i === 3 ? { ...a, answer: (a.answer === 0 ? 1 : 0) as QuizAnswer } : a));
    expect(verifyQuiz(wrong)).toBe(false);
  });
  it("grades the transformed deal, not the base one", () => {
    // the same base deal under a different seat order has a different right answer
    const solo = ten.find((d) => d.answer !== "split")!;
    const p = parseDealId(solo.id)!;
    const other: DealTransform = { perm: [p.t.perm[1], p.t.perm[2], p.t.perm[0]], suits: p.t.suits };
    const swapped = right.map((a) => (a.id === solo.id ? { id: dealId(p.base.id, other), answer: a.answer } : a));
    expect(verifyQuiz(swapped)).toBe(false);
  });
  it("rejects duplicates (also of one base deal under two transforms), unknown ids and wrong length", () => {
    expect(verifyQuiz([...right.slice(0, 9), right[0]])).toBe(false);
    const p = parseDealId(right[0].id)!;
    const twin = dealId(p.base.id, { perm: p.t.perm, suits: p.t.suits === "shdc" ? "hsdc" : "shdc" });
    expect(verifyQuiz([...right.slice(0, 9), { id: twin, answer: right[0].answer }])).toBe(false);
    expect(verifyQuiz([...right.slice(0, 9), { id: "nope", answer: 0 }])).toBe(false);
    expect(verifyQuiz(right.slice(0, 9))).toBe(false);
  });
});
