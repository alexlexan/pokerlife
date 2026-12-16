// api/src/lib/learn/razz.test.ts
import { describe, expect, it } from "vitest";
import { cardKey, parseCard } from "./hands";
import { compareLow, lowFive, razzBest } from "./razz";

const low = (s: string) => razzBest(s.split(" ").map(parseCard));

describe("razzBest", () => {
  it("the ace is low and straights/flushes don't count: the wheel", () => {
    expect(low("As 2s 3s 4s 5s Kd Qc").ranks).toEqual([5, 4, 3, 2, 1]);
  });
  it("pairs are skipped: the five lowest distinct ranks", () => {
    expect(low("2s 2d 3c 4h 8s 9d Kc").ranks).toEqual([9, 8, 4, 3, 2]);
  });
  it("lists the five cards high to low", () => {
    expect(low("As 2s 3s 4s 5s Kd Qc").cards.map(cardKey)).toEqual(["5s", "4s", "3s", "2s", "As"]);
  });
  it("compares from the top card down: 8-6-4-3-2 beats 8-7-3-2-A", () => {
    expect(compareLow(low("8s 6d 4c 3h 2s Kd Kc"), low("8d 7c 3s 2h Ac Qd Qh"))).toBeGreaterThan(0);
    expect(compareLow(low("8d 7c 3s 2h Ac Qd Qh"), low("8s 6d 4c 3h 2s Kd Kc"))).toBeLessThan(0);
  });
  it("a lower top card wins whatever follows: 7-6-5-4-3 beats 8-3-2-A-4", () => {
    expect(compareLow(low("7s 6d 5c 4h 3s Kd Kc"), low("8d 3c 2s Ah 4c Qd Qh"))).toBeGreaterThan(0);
  });
  it("equal lows tie", () => {
    expect(compareLow(low("8s 6d 4c 3h 2s Kd Kc"), low("8d 6c 4s 3d 2h Qd Qh"))).toBe(0);
  });
  it("needs five distinct ranks", () => {
    expect(() => low("2s 2d 3c 3h 4s 5d Kc")).not.toThrow();
    expect(() => low("2s 2d 2c 3h 3s 4d 4c")).toThrow();
  });
});

describe("lowFive (eight or better)", () => {
  const c = (s: string) => s.split(" ").map(parseCard);
  it("five distinct ranks, none above 8, ace = 1; read high to low", () => {
    expect(lowFive(c("Ah 2c 5d 7s 8h"))!.ranks).toEqual([8, 7, 5, 2, 1]);
    expect(lowFive(c("Ah 2c 5d 7s 9h"))).toBeNull(); // a nine
    expect(lowFive(c("Ah 2c 2d 7s 8h"))).toBeNull(); // a pair
  });
});
