import { describe, expect, it } from "vitest";
import { parseCard } from "./hands";
import { compareBringIn, compareUp, upHand } from "./stud";

const cards = (s: string) => s.split(" ").map(parseCard);
const up = (s: string) => upHand(cards(s));

describe("upHand", () => {
  it("reads categories from 2–4 open cards; no straights or flushes", () => {
    expect(up("9s 9h Kd").category).toBe("pair");
    expect(up("9s 9h Kd Kc").category).toBe("two_pair");
    expect(up("9s 9h 9d").category).toBe("trips");
    expect(up("9s 9h 9d 9c").category).toBe("quads");
    expect(up("5h 6h 7h 8h").category).toBe("high_card"); // four to a straight flush: still high card
  });
  it("groups: the made ranks first, then kickers high to low", () => {
    expect(up("Kd 9s 7c 9h").groups).toEqual([9, 13, 7]);
    expect(up("Kd 9s 9h Kc").groups).toEqual([13, 9]);
  });
});

describe("compareUp", () => {
  it("a pair beats ace-king; two pair beat aces; the kicker decides equal pairs", () => {
    expect(compareUp(up("3c 3d"), up("As Kh"))).toBeGreaterThan(0);
    expect(compareUp(up("4c 4d 2s 2h"), up("Ac Ad Kh Qs"))).toBeGreaterThan(0);
    expect(compareUp(up("9c 9d Kh"), up("9s 9h Qd"))).toBeGreaterThan(0);
    expect(compareUp(up("9c 9d Kh"), up("9s 9h Kd"))).toBe(0);
  });
});

describe("compareBringIn", () => {
  it("the lower door card brings in; the ace is high; clubs < diamonds < hearts < spades", () => {
    expect(compareBringIn(parseCard("2s"), parseCard("3c"))).toBeGreaterThan(0);
    expect(compareBringIn(parseCard("Kc"), parseCard("Ac"))).toBeGreaterThan(0);
    expect(compareBringIn(parseCard("2c"), parseCard("2d"))).toBeGreaterThan(0);
    expect(compareBringIn(parseCard("2h"), parseCard("2s"))).toBeGreaterThan(0);
  });
});
