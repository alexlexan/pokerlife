import { describe, expect, it } from "vitest";
import { indexOf } from "./deck";
import { CATEGORY, CATEGORY_KEYS, categoryOf, evaluate, handValue } from "./eval";
import { mulberry32 } from "./rng";

const v = (s: string) => evaluate(s.split(" ").map(indexOf));
const cat = (s: string) => categoryOf(v(s));

describe("evaluate", () => {
  it("finds every category", () => {
    expect(cat("As Ks Qs Js Ts")).toBe(CATEGORY.straight_flush);
    expect(cat("9c 9d 9h 9s 2d")).toBe(CATEGORY.quads);
    expect(cat("9c 9d 9h 2s 2d")).toBe(CATEGORY.full_house);
    expect(cat("Ah 9h 7h 4h 2h")).toBe(CATEGORY.flush);
    expect(cat("9c 8d 7h 6s 5d")).toBe(CATEGORY.straight);
    expect(cat("9c 9d 9h 6s 5d")).toBe(CATEGORY.trips);
    expect(cat("9c 9d 6h 6s 5d")).toBe(CATEGORY.two_pair);
    expect(cat("9c 9d 7h 6s 5d")).toBe(CATEGORY.pair);
    expect(cat("Kc 9d 7h 6s 4d")).toBe(CATEGORY.high);
  });
  it("wheel is the lowest straight and straight flush", () => {
    expect(cat("Ac 2d 3h 4s 5d")).toBe(CATEGORY.straight);
    expect(v("Ac 2d 3h 4s 5d")).toBeLessThan(v("2c 3d 4h 5s 6d"));
    expect(cat("Ah 2h 3h 4h 5h")).toBe(CATEGORY.straight_flush);
  });
  it("kickers decide, equal hands tie", () => {
    expect(v("Ac Ad Kh 7s 2d")).toBeGreaterThan(v("Ah As Qh 7c 2c"));
    expect(v("Ac Ad Kh 7s 2d")).toBe(v("Ah As Kd 7c 2c"));
    expect(v("9c 9d 6h 6s Ad")).toBeGreaterThan(v("9h 9s 6d 6c Kd"));
  });
  it("7 cards: best five", () => {
    expect(cat("Ah Kh 2h 5h 9c Td 7h")).toBe(CATEGORY.flush);
    expect(cat("9c 9d 9h 6s 6d 6c 2d")).toBe(CATEGORY.full_house); // two trips → nines full of sixes
    expect(v("9c 9d 9h 6s 6d 6c 2d")).toBe(v("9c 9d 9h 6s 6d 4c 2d"));
    expect(v("9c 9d 6h 6s 4d 4c Ad")).toBe(v("9c 9d 6h 6s Ad 2c 3d")); // third pair is not the kicker over an ace
    expect(cat("Ac Kc Qd Jh Ts 9c 2d")).toBe(CATEGORY.straight);
  });
});

describe("handValue", () => {
  const h = (s: string) => s.split(" ").map(indexOf);
  it("Omaha: exactly two from the hand and three from the board", () => {
    // one heart in hand: no flush
    expect(categoryOf(handValue("plo4", h("Ah Kc 7d 2s"), h("Qh 9h 5h 3h 8c")))).not.toBe(CATEGORY.flush);
    // four to a straight on the board need two connecting cards in hand
    expect(categoryOf(handValue("plo4", h("Ac Ad 2c 3d"), h("9h Ts Jd Qc 4s")))).toBe(CATEGORY.pair);
    // trips in hand play only as a pair
    expect(categoryOf(handValue("plo4", h("Kc Kd Kh 2s"), h("9h 7s 4d 3c 2d")))).toBe(CATEGORY.pair);
    expect(categoryOf(handValue("plo5", h("Ah 2h Kc Qd 7s"), h("Qh 9h 5h 3c 8c")))).toBe(CATEGORY.flush);
  });
  it("holdem: hole + board as seven cards", () => {
    expect(handValue("nlh", h("Ah Kh"), h("Qh Jh Th 2c 3d"))).toBe(evaluate(h("Ah Kh Qh Jh Th")));
  });
  it("matches a brute-force 5-of-7 search on random hands", () => {
    const rnd = mulberry32(42);
    for (let n = 0; n < 3000; n++) {
      const deck = Array.from({ length: 52 }, (_, i) => i);
      for (let i = 51; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      const seven = deck.slice(0, 7);
      let best = -1;
      for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) best = Math.max(best, evaluate(seven.filter((_, k) => k !== a && k !== b)));
      expect(evaluate(seven)).toBe(best);
    }
  });
});

describe("CATEGORY_KEYS", () => {
  it("is consistent with CATEGORY", () => {
    for (const [k, n] of Object.entries(CATEGORY)) expect(CATEGORY_KEYS[n], k).toBe(k === "high" ? "high_card" : k);
  });
});
