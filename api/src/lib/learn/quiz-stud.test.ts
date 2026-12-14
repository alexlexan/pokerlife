// api/src/lib/learn/quiz-stud.test.ts — the seven-card stud «Кто ходит первым?» pool (quiz-deals-stud.ts).
import { describe, it, expect } from "vitest";
import { STUD_DEALS } from "./quiz-deals-stud";
import { GAMES } from "./quiz-games";
import { answerOf, parseDealId, pickQuiz, reasonOf, transformDeal, verifyQuiz, type QuizStepAnswer } from "./quiz";

/** A seeded PRNG (mulberry32), so runs are reproducible. */
function seeded(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Worked out by hand from quiz-deals-stud.ts, not with the evaluator: who acts first in the base deal. Third street —
// the lowest door card (ace high; equal ranks — ♣ < ♦ < ♥ < ♠); later — the best open hand.
const GOLDEN: Record<string, 0 | 1 | 2> = {
  st01: 1, st02: 0, st03: 2, st04: 0, st05: 1, st06: 2, // the low card in plain sight
  st07: 2, st08: 0, st09: 1, st10: 2, st11: 1, st12: 0, // the ace is high; close cards
  st13: 1, st14: 2, st15: 1, st16: 0, st17: 2, st18: 0, // equal ranks, the suit decides
  st19: 0, st20: 1, st21: 2, st22: 0, st23: 1, st24: 2, // a pair against high cards
  st25: 1, st26: 0, st27: 1, st28: 1, st29: 2, st30: 0, // two pair > aces, trips > two pair, the 2nd/3rd card
  st31: 1, st32: 0, st33: 2, st34: 1, st35: 1, st36: 2, // kickers; four suited / connected is just high card
};

const ups = (id: string) => STUD_DEALS.find((d) => d.id === id)!;
const SUIT_PERMS = (() => {
  const out: string[] = [];
  const go = (rest: string, acc: string) => (rest ? [...rest].forEach((c) => go(rest.replace(c, ""), acc + c)) : out.push(acc));
  go("shdc", "");
  return out;
})();
const RANKS = "23456789TJQKA";
/** Four open cards of one suit, or four ranks in a row — they look like a draw but count as high cards. */
const looksLikeDraw = (cards: string[]) => {
  if (cards.length !== 4) return false;
  if (new Set(cards.map((c) => c[1])).size === 1) return true;
  const r = cards.map((c) => RANKS.indexOf(c[0])).sort((a, b) => a - b);
  return new Set(r).size === 4 && r[3] - r[0] === 3;
};

describe("Stud quiz pool", () => {
  it("has ≥ 36 deals with unique st-ids", () => {
    expect(STUD_DEALS.length).toBeGreaterThanOrEqual(36);
    expect(new Set(STUD_DEALS.map((d) => d.id)).size).toBe(STUD_DEALS.length);
    for (const d of STUD_DEALS) expect(d.id).toMatch(/^st\d\d$/);
  });
  it("12 easy, 12 medium, 12 hard; 18 on third street, 6 each with 2, 3 and 4 open cards", () => {
    for (const level of ["easy", "medium", "hard"]) expect(STUD_DEALS.filter((d) => d.level === level)).toHaveLength(12);
    for (const [n, count] of [[1, 18], [2, 6], [3, 6], [4, 6]]) {
      expect(STUD_DEALS.filter((d) => d.players[0].cards.length === n)).toHaveLength(count);
    }
  });
  it.each(STUD_DEALS.map((d) => [d.id, d] as const))("%s: open cards only, the same number per player, no card twice", (_id, d) => {
    expect(d.board).toEqual([]);
    const n = d.players[0].cards.length;
    for (const p of d.players) expect(p.cards).toHaveLength(n);
    const all = d.players.flatMap((p) => p.cards);
    for (const c of all) expect(c).toMatch(/^[2-9TJQKA][shdc]$/);
    expect(new Set(all).size).toBe(all.length);
  });
  it("one player acts first, never a split; later streets never have equal open hands", () => {
    for (const d of STUD_DEALS) {
      expect(() => GAMES.stud.grade(d), d.id).not.toThrow();
      expect(answerOf(d, "stud"), d.id).not.toBe("split");
    }
  });
  it("traps: ≥ 6 suit bring-ins over ♣/♦, ♦/♥, ♥/♠, ♣/♠", () => {
    const suits = STUD_DEALS.map((d) => reasonOf(d, "stud")).flatMap((r) => (r.kind === "bringInSuit" ? [r.win + r.lose] : []));
    expect(suits.length).toBeGreaterThanOrEqual(6);
    for (const pair of ["cd", "dh", "hs", "cs"]) expect(suits).toContain(pair);
  });
  it("traps: ≥ 2 third streets where an ace shows but a card of 10 or more brings in (the ace is high)", () => {
    const aceHigh = STUD_DEALS.filter((d) => {
      if (d.players[0].cards.length !== 1) return false;
      const doors = d.players.map((p) => p.cards[0]);
      const w = doors[answerOf(d, "stud") as number];
      return doors.some((c) => c[0] === "A") && RANKS.indexOf(w[0]) >= RANKS.indexOf("T");
    });
    expect(aceHigh.length).toBeGreaterThanOrEqual(2);
  });
  it("traps: ≥ 3 later streets decided by a kicker (reason «up», pos ≥ 2)", () => {
    const kickers = STUD_DEALS.map((d) => reasonOf(d, "stud")).filter((r) => r.kind === "up" && r.pos >= 2);
    expect(kickers.length).toBeGreaterThanOrEqual(3);
  });
  it("traps: ≥ 2 deals where a player who doesn't act first shows four suited or four in a row", () => {
    const draws = STUD_DEALS.filter((d) => d.players.some((p, i) => i !== answerOf(d, "stud") && looksLikeDraw(p.cards)));
    expect(draws.length).toBeGreaterThanOrEqual(2);
  });
  it("the reason kind holds under every suit remap (equal ranks stay equal; who brings in on them may change)", () => {
    expect(SUIT_PERMS).toHaveLength(24);
    for (const d of STUD_DEALS) {
      const kind = reasonOf(d, "stud").kind;
      for (const suits of SUIT_PERMS) {
        const t = transformDeal(d, { perm: [0, 1, 2], suits });
        expect(reasonOf(t, "stud").kind, `${d.id} ${suits}`).toBe(kind);
        if (d.players[0].cards.length > 1) expect(answerOf(t, "stud"), `${d.id} ${suits}`).toBe(answerOf(d, "stud"));
      }
    }
  });
  it("the deciding card named in the comments is the evaluator's", () => {
    expect(reasonOf(ups("st01"), "stud")).toEqual({ kind: "bringIn", win: "2", lose: "9" });
    expect(reasonOf(ups("st07"), "stud")).toEqual({ kind: "bringIn", win: "Q", lose: "K" });
    expect(reasonOf(ups("st13"), "stud")).toEqual({ kind: "bringInSuit", rank: "2", win: "c", lose: "d" });
    expect(reasonOf(ups("st17"), "stud")).toEqual({ kind: "bringInSuit", rank: "7", win: "c", lose: "h" });
    expect(reasonOf(ups("st25"), "stud")).toEqual({ kind: "category", win: "two_pair", lose: "pair" });
    expect(reasonOf(ups("st29"), "stud")).toEqual({ kind: "up", category: "high_card", win: "7", lose: "4", pos: 3 });
    expect(reasonOf(ups("st33"), "stud")).toEqual({ kind: "up", category: "pair", win: "K", lose: "Q", pos: 2 });
    expect(reasonOf(ups("st35"), "stud")).toEqual({ kind: "category", win: "pair", lose: "high_card" });
    expect(reasonOf(ups("st36"), "stud")).toEqual({ kind: "up", category: "pair", win: "5", lose: "4", pos: 3 });
  });
  it("the golden table covers every deal", () => {
    expect(Object.keys(GOLDEN).sort()).toEqual(STUD_DEALS.map((d) => d.id).sort());
  });
  it.each(STUD_DEALS.map((d) => [d.id, d] as const))("%s: who acts first matches the hand-worked table", (id, d) => {
    expect(answerOf(d, "stud")).toBe(GOLDEN[id]);
  });
});

describe("Stud pickQuiz / verifyQuiz", () => {
  const runs = Array.from({ length: 200 }, (_, i) => pickQuiz(seeded(i + 1), "stud"));
  it("10 distinct base deals, 3 easy / 4 medium / 3 hard in order, no splits, each seat first ≥ 2", () => {
    for (const q of runs) {
      expect(q).toHaveLength(10);
      expect(new Set(q.map((d) => d.id.split("-")[0])).size).toBe(10);
      expect(q.map((d) => parseDealId(d.id, "stud")!.base.level))
        .toEqual([...Array(3).fill("easy"), ...Array(4).fill("medium"), ...Array(3).fill("hard")]);
      expect(q.filter((d) => d.answer === "split")).toHaveLength(0);
      for (const seat of [0, 1, 2]) expect(q.filter((d) => d.answer === seat).length).toBeGreaterThanOrEqual(2);
    }
  });
  it("every issued answer is the regrade of the base deal under the transform in its id", () => {
    for (const q of runs) for (const d of q) {
      const { base, t } = parseDealId(d.id, "stud")!;
      expect(d.answer, d.id).toBe(answerOf(transformDeal(base, t), "stud"));
      expect(d.steps.map((s) => s.key)).toEqual(["first"]);
    }
  });
  it("a suit bring-in drawn under a remap: the answer follows the remapped suits, and the run verifies", () => {
    // the first seed whose run has a suit bring-in remapped so the base winner no longer brings in
    const seed = Array.from({ length: 200 }, (_, i) => i + 1).find((s) => pickQuiz(seeded(s), "stud").some((d) => {
      const { base, t } = parseDealId(d.id, "stud")!;
      return reasonOf(base, "stud").kind === "bringInSuit" && answerOf(transformDeal(base, { perm: [0, 1, 2], suits: t.suits }), "stud") !== answerOf(base, "stud");
    }))!;
    expect(seed).toBeDefined();
    const q = pickQuiz(seeded(seed), "stud");
    for (const d of q.filter((x) => reasonOf(parseDealId(x.id, "stud")!.base, "stud").kind === "bringInSuit")) {
      const { base, t } = parseDealId(d.id, "stud")!;
      expect(d.answer).toBe(answerOf(transformDeal(base, t), "stud"));
      expect(d.reason.kind).toBe("bringInSuit");
    }
    expect(verifyQuiz(q.map((d) => ({ id: d.id, answer: d.answer })), "stud")).toBe(true);
  });
  it("verifyQuiz: right answers (single or as arrays) pass, one wrong answer fails, another game fails", () => {
    const q = pickQuiz(seeded(7), "stud");
    const right = q.map((d) => ({ id: d.id, answer: d.answer as QuizStepAnswer }));
    expect(verifyQuiz(right, "stud")).toBe(true);
    expect(verifyQuiz(q.map((d) => ({ id: d.id, answer: [d.answer] })), "stud")).toBe(true);
    const wrong = right.map((a, i) => (i === 4 ? { ...a, answer: (((a.answer as number) + 1) % 3) as QuizStepAnswer } : a));
    expect(verifyQuiz(wrong, "stud")).toBe(false);
    for (const g of ["holdem", "razz", "omaha-hi-lo"] as const) expect(verifyQuiz(right, g)).toBe(false);
  });
});
