// api/src/lib/learn/hands.test.ts
import { describe, it, expect } from "vitest";
import { parseCard, bestHand, cardKey, compareHands, displayCategory, explainTie, explainWin, readingOrder } from "./hands";

const c = (s: string) => s.split(" ").map(parseCard);

describe("parseCard", () => {
  it("parses rank and suit", () => {
    expect(parseCard("Ah")).toEqual({ rank: 14, suit: "h" });
    expect(parseCard("Tc")).toEqual({ rank: 10, suit: "c" });
    expect(parseCard("2s")).toEqual({ rank: 2, suit: "s" });
  });
  it("rejects bad input", () => {
    expect(() => parseCard("1h")).toThrow();
    expect(() => parseCard("Ax")).toThrow();
  });
});

describe("bestHand", () => {
  it.each([
    ["Ah Kh Qh Jh Th 2c 3d", "straight_flush"],
    ["9s 9h 9d 9c 2h 3c 4d", "quads"],
    ["9s 9h 9d 2c 2h 3c 4d", "full_house"],
    ["Ah 9h 7h 4h 2h Kc Qd", "flush"],
    ["5c 4d 3h 2s Ah Kc Kd", "straight"],
    ["9s 9h 9d Ac Kh 3c 4d", "trips"],
    ["9s 9h 4d 4c Ah 3c 2d", "two_pair"],
    ["9s 9h 4d 5c Ah 3c Jd", "pair"],
    ["9s 8h 4d 5c Ah 3c Jd", "high_card"],
  ])("%s → %s", (cards, cat) => {
    expect(bestHand(c(cards)).category).toBe(cat);
  });
  it("wheel is a five-high straight", () => {
    expect(bestHand(c("5c 4d 3h 2s Ah 9c 9d")).ranks).toEqual([5, 4, 3, 2, 1]);
  });
  it("returns the five cards used", () => {
    expect(bestHand(c("Ah Kh Qh Jh Th 2c 3d")).cards.map((x) => x.rank).sort((a, b) => b - a)).toEqual([14, 13, 12, 11, 10]);
  });
});

describe("compareHands", () => {
  it("kicker decides", () => {
    const board = "Ks 9h 7d 4c 2s";
    const a = bestHand(c(`Kh Qc ${board}`));
    const b = bestHand(c(`Kd Jd ${board}`));
    expect(compareHands(a, b)).toBeGreaterThan(0);
  });
  it("board plays → tie", () => {
    const board = "As Ks Qs Js Ts";
    expect(compareHands(bestHand(c(`2h 3h ${board}`)), bestHand(c(`4d 5d ${board}`)))).toBe(0);
  });
  it("set beats top pair", () => {
    const board = "Ks 9h 7d 4c 2s";
    expect(compareHands(bestHand(c(`9c 9d ${board}`)), bestHand(c(`Kh Qc ${board}`)))).toBeGreaterThan(0);
  });
  it("a wheel loses to a six-high straight", () => {
    expect(compareHands(bestHand(c("5c 4d 3h 2s Ah")), bestHand(c("6c 5d 4h 3s 2h")))).toBeLessThan(0);
  });
  it("flushes compare down to the fifth card", () => {
    expect(compareHands(bestHand(c("Ah Jh 9h 7h 3h")), bestHand(c("Ad Jd 9d 7d 2d")))).toBeGreaterThan(0);
  });
  it("quads compare by the kicker", () => {
    expect(compareHands(bestHand(c("9s 9h 9d 9c Ks")), bestHand(c("9s 9h 9d 9c Qs")))).toBeGreaterThan(0);
  });
  it("two sets make the higher full house", () => {
    const h = bestHand(c("8s 8h 8d 4c 4s 4h Kd"));
    expect(h.category).toBe("full_house");
    expect(h.ranks).toEqual([8, 4]);
  });
});

describe("reasons", () => {
  it("names a royal flush", () => expect(displayCategory(bestHand(c("Ah Kh Qh Jh Th 2c 3d")))).toBe("royal_flush"));
  it("a king-high straight flush is not royal", () => expect(displayCategory(bestHand(c("9h Kh Qh Jh Th 2c 3d")))).toBe("straight_flush"));
  it("explainWin: kicker rank, 10 as «10»", () => {
    const board = "Ks 9h 7d 4c 2s";
    expect(explainWin(bestHand(c(`Kh Tc ${board}`)), bestHand(c(`Kd 8d ${board}`)))).toEqual({
      kind: "rank", category: "pair", part: "kicker", win: "10", lose: "9", pos: 2, shared: 2, // K-10-9 vs K-9-8
    });
  });
  it("explainTie: board vs same five", () => {
    const board = c("As Ks Qs Js Ts");
    expect(explainTie(bestHand([...c("2h 3h"), ...board]), board)).toEqual({ kind: "board", category: "royal_flush" });
    const b2 = c("Kh 9d 6c 4s 3h");
    expect(explainTie(bestHand([...c("Ac Qd"), ...b2]), b2)).toEqual({ kind: "same", category: "high_card", shared: 2 });
  });
});

describe("readingOrder", () => {
  const read = (cards: string) => readingOrder(bestHand(c(cards))).map(cardKey).join(" ");
  it("pair first, then kickers high to low", () => expect(read("8c Kd 9d 8h Js 3c 2d")).toBe("8c 8h Kd Js 9d"));
  it("full house: the three, then the pair", () => expect(read("Kd 8s 8h 4d 4c Kc 8d")).toBe("8s 8h 8d Kd Kc"));
  it("two pair: top pair, second pair, kicker", () => expect(read("Ac 4c Ks Qh 7d 7c Kd")).toBe("Ks Kd 7d 7c Ac"));
  it("a wheel reads 5 4 3 2 A", () => expect(read("Ad 2c 5s 4h 3d Kc Kh").split(" ").map((x) => x[0]).join("")).toBe("5432A"));
});
