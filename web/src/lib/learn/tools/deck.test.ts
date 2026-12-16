import { describe, expect, it } from "vitest";
import { DECK, codeOf, indexOf, isCode } from "./deck";
import { mulberry32 } from "./rng";

describe("deck", () => {
  it("has 52 distinct codes, index ↔ code round-trips", () => {
    expect(DECK).toHaveLength(52);
    expect(new Set(DECK).size).toBe(52);
    for (const c of DECK) expect(codeOf(indexOf(c))).toBe(c);
  });
  it("index = rank*4 + suit, ranks 2..A = 0..12, suits s h d c", () => {
    expect(indexOf("2s")).toBe(0);
    expect(indexOf("2c")).toBe(3);
    expect(indexOf("As")).toBe(48);
    expect(indexOf("Td")).toBe(8 * 4 + 2);
  });
  it("validates codes", () => {
    expect(isCode("Ah")).toBe(true);
    expect(isCode("10h")).toBe(false);
    expect(isCode("Ax")).toBe(false);
    expect(isCode("xx")).toBe(false);
  });
  it("mulberry32 is deterministic and in [0,1)", () => {
    const a = mulberry32(7), b = mulberry32(7);
    for (let i = 0; i < 100; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});
