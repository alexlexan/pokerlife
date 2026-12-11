// api/src/lib/learn/hands.test.ts
import { describe, it, expect } from "vitest";
import { parseCard, bestHand, compareHands } from "./hands";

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
});
