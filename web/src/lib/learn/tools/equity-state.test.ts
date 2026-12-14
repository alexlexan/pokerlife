// web/src/lib/learn/tools/equity-state.test.ts
import { describe, expect, it } from "vitest";
import { calcInput, emptyState, reduce, usedCards, type EquityState } from "./equity-state";
import { mulberry32 } from "./rng";

const pick = (s: EquityState, ...codes: string[]) => codes.reduce((x, code) => reduce(x, { type: "pick", code }), s);

describe("equity state", () => {
  it("starts on seat 1 card 1; picking fills the seat, then the next seat", () => {
    let s = pick(emptyState("nlh"), "As", "Ks", "Qh");
    expect(s.seats[0]).toEqual(["As", "Ks"]);
    expect(s.seats[1]).toEqual(["Qh", null]);
    expect(s.focus).toEqual({ seat: 1, i: 1 });
    s = reduce(s, { type: "focus", slot: { seat: "board", i: 0 } });
    s = pick(s, "Kh", "Ts", "4s");
    expect(s.board).toEqual(["Kh", "Ts", "4s", null, null]);
    expect(s.focus).toEqual({ seat: "board", i: 3 });
  });
  it("after a pick focus returns to an earlier empty slot of the same seat before the next seat", () => {
    let s = reduce(emptyState("nlh"), { type: "focus", slot: { seat: 0, i: 1 } });
    s = pick(s, "As");
    expect(s.seats[0]).toEqual([null, "As"]);
    expect(s.focus).toEqual({ seat: 0, i: 0 });
  });
  it("a card already on the table cannot be picked again", () => {
    const s = pick(emptyState("nlh"), "As", "As");
    expect(s.seats[0]).toEqual(["As", null]);
  });
  it("after the last seat and the last board card focus is cleared", () => {
    let s = reduce(emptyState("nlh"), { type: "focus", slot: { seat: 8, i: 0 } });
    s = pick(s, "2c", "3c");
    expect(s.focus).toBeNull();
    s = reduce(s, { type: "focus", slot: { seat: "board", i: 4 } });
    s = pick(s, "4c");
    expect(s.focus).toBeNull();
  });
  it("remove frees the card and focuses its slot", () => {
    let s = pick(emptyState("nlh"), "As", "Ks");
    s = reduce(s, { type: "remove", slot: { seat: 0, i: 0 } });
    expect(s.seats[0]).toEqual([null, "Ks"]);
    expect(s.focus).toEqual({ seat: 0, i: 0 });
    expect(usedCards(s).has("As")).toBe(false);
  });
  it("switching game clears hands to the new size and keeps the board", () => {
    let s = reduce(pick(emptyState("nlh"), "As", "Ks"), { type: "focus", slot: { seat: "board", i: 0 } });
    s = pick(s, "2c", "3c", "4c");
    s = reduce(s, { type: "game", game: "plo5" });
    expect(s.seats[0]).toEqual([null, null, null, null, null]);
    expect(s.board.slice(0, 3)).toEqual(["2c", "3c", "4c"]);
  });
  it("random deals the seats that have a card, or the first two", () => {
    const a = reduce(emptyState("plo4"), { type: "random", rnd: mulberry32(1) });
    expect(a.seats.filter((x) => x.every(Boolean))).toHaveLength(2);
    let b = reduce(emptyState("nlh"), { type: "focus", slot: { seat: 4, i: 0 } });
    b = pick(b, "As");
    b = reduce(b, { type: "random", rnd: mulberry32(2) });
    expect(b.seats[4][0]).toBe("As");
    expect(b.seats[4][1]).not.toBeNull();
    expect(b.seats.filter((x) => x.every(Boolean)).map((x) => b.seats.indexOf(x))).toEqual([0, 4]);
    expect(b.seats.filter((x) => x.some(Boolean))).toHaveLength(2);
    const all = [...b.seats.flat(), ...b.board].filter(Boolean);
    expect(new Set(all).size).toBe(all.length);
  });
  it("random with every seat started deals all of them without repeats", () => {
    let s = emptyState("plo5");
    const deck = ["2c", "3c", "4c", "5c", "6c", "7c", "8c", "9c", "Tc"];
    deck.forEach((code, n) => (s = pick(reduce(s, { type: "focus", slot: { seat: n, i: 0 } }), code)));
    s = reduce(s, { type: "random", rnd: mulberry32(3) });
    expect(s.seats.every((r) => r.every(Boolean))).toBe(true);
    const all = [...s.seats.flat(), ...s.board].filter(Boolean);
    expect(all).toHaveLength(45);
    expect(new Set(all).size).toBe(45);
  });
  it("random on complete hands re-deals them from scratch; the board stays", () => {
    let s = pick(emptyState("nlh"), "As", "Ks", "Qh", "Qd");
    s = pick(reduce(s, { type: "focus", slot: { seat: "board", i: 0 } }), "Kh", "Ts", "4s");
    const a = reduce(s, { type: "random", rnd: mulberry32(5) });
    expect(a.board.slice(0, 3)).toEqual(["Kh", "Ts", "4s"]);
    expect(a.seats.filter((r) => r.some(Boolean))).toHaveLength(2);
    expect([a.seats[0], a.seats[1]]).not.toEqual([s.seats[0], s.seats[1]]);
    const b = reduce(a, { type: "random", rnd: mulberry32(6) });
    expect([b.seats[0], b.seats[1]]).not.toEqual([a.seats[0], a.seats[1]]);
    for (const x of [a, b]) {
      const all = [...x.seats.flat(), ...x.board].filter(Boolean);
      expect(all).toHaveLength(7);
      expect(new Set(all).size).toBe(7);
    }
  });
  it("calcInput: complete hands, missing counts and hints", () => {
    let s = pick(emptyState("nlh"), "As", "Ks", "Qh");
    expect(calcInput(s)).toMatchObject({ hint: "need-hands", missing: { 1: 1 } });
    s = pick(s, "Qd");
    expect(calcInput(s)).toMatchObject({ hint: null, hands: [{ seat: 0 }, { seat: 1 }], board: [] });
    s = pick(reduce(s, { type: "focus", slot: { seat: "board", i: 0 } }), "2c");
    expect(calcInput(s).hint).toBe("need-flop");
  });
});
