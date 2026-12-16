// api/src/lib/learn/omaha.test.ts
import { describe, expect, it } from "vitest";
import { cardKey, parseCard } from "./hands";
import { omahaBest, omahaLow } from "./omaha";

const cs = (s: string) => s.split(" ").map(parseCard);
const best = (hole: string, board: string) => omahaBest(cs(hole), cs(board));

describe("omahaBest", () => {
  it("one suited card in hand is not a flush", () => {
    expect(best("Ah Kd Qc Js", "2h 5h 8h Th 3c").category).not.toBe("flush");
  });
  it("two suited cards in hand make the flush", () => {
    expect(best("Ah Kh Qc Js", "2h 5h 8h Td 3c").category).toBe("flush");
  });
  it("four to a straight on the board needs two from the hand", () => {
    expect(best("As Ad Kc Kd", "5h 6c 7d 8s 2c").category).toBe("pair");
    expect(best("9s Td Kc Kd", "5h 6c 7d 8s 2c").category).toBe("straight");
  });
  it("trips in hand play only as a pair", () => {
    expect(best("Qs Qd Qc 2d", "Ah 7c 9d 3s Kh").category).toBe("pair");
  });
  it("a full board is not the hand: a board straight needs two hole cards", () => {
    expect(best("2s 2d Kc Kd", "5h 6c 7d 8s 9c").category).toBe("pair");
  });
  it("uses exactly two hole cards and three board cards", () => {
    const h = best("9s 9d 4c 2h", "9h 9c Ks 7d 3h");
    expect(h.category).toBe("quads");
    const hole = new Set(["9s", "9d", "4c", "2h"]);
    expect(h.cards.map(cardKey).filter((c) => hole.has(c))).toHaveLength(2);
  });
  it("rejects a wrong card count", () => {
    expect(() => best("9s 9d 4c", "9h 9c Ks 7d 3h")).toThrow();
  });
});

describe("omahaLow", () => {
  it("exactly two hole cards and three board cards", () => {
    expect(omahaLow(cs("Ah 2c Kd Qs"), cs("3d 5s 8h Jc Tc"))!.ranks).toEqual([8, 5, 3, 2, 1]);
    expect(omahaLow(cs("Ah Kc Qd Js"), cs("2d 3s 4h 5c 8c"))).toBeNull(); // one low card in the hand
    expect(omahaLow(cs("Ah 2c 3d 4s"), cs("5d 9s Th Jc Qc"))).toBeNull(); // one low card on the board
  });
  it("a paired hand still plays two different low cards", () => {
    expect(omahaLow(cs("Ah Ad 2c Ks"), cs("4d 6s 7h Jc Tc"))!.ranks).toEqual([7, 6, 4, 2, 1]);
  });
  it("the best of the tries", () => {
    // two hole cards only: A-2 + 4-5-7 (5-4-3-2-A would need three hole cards)
    expect(omahaLow(cs("Ah 2c 3d 8s"), cs("4d 5s 7h Jc Tc"))!.ranks).toEqual([7, 5, 4, 2, 1]);
  });
});
