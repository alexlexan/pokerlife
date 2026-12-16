import { describe, expect, it } from "vitest";
import { HANDS, combos, handAt, isHand } from "./hands";

describe("hands", () => {
  it("169 hands in grid order: pairs on the diagonal, suited above, offsuit below", () => {
    expect(HANDS).toHaveLength(169);
    expect(new Set(HANDS).size).toBe(169);
    expect(handAt(0, 0)).toBe("AA");
    expect(handAt(0, 1)).toBe("AKs");
    expect(handAt(1, 0)).toBe("AKo");
    expect(handAt(12, 11)).toBe("32o");
    expect(handAt(12, 12)).toBe("22");
    expect(HANDS[13]).toBe("AKo");
  });
  it("combos: pair 6, suited 4, offsuit 12 — 1326 in all", () => {
    expect([combos("QQ"), combos("AJs"), combos("72o")]).toEqual([6, 4, 12]);
    expect(HANDS.reduce((s, h) => s + combos(h), 0)).toBe(1326);
  });
  it("isHand", () => {
    expect(isHand("T9s")).toBe(true);
    expect(isHand("9Ts")).toBe(false);
    expect(isHand("AA s")).toBe(false);
  });
});
