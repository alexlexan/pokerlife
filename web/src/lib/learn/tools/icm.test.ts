import { describe, expect, it } from "vitest";
import { chipChop, icm } from "./icm";

const close = (a: number[], b: number[], d = 2) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i], d));

describe("icm", () => {
  it("3 players", () => close(icm([5000, 3000, 2000], [50, 30, 20]), [38.39, 32.75, 28.86]));
  it("bubble: 4 players, 3 paid places", () => close(icm([4000, 3000, 2000, 1000], [50, 30, 20]), [33.6, 29.49, 23.59, 13.32]));
  it("9-handed final table (the preset)", () =>
    close(
      icm([4850000, 3620000, 2975000, 2410000, 1890000, 1540000, 1180000, 905000, 630000], [182400, 118300, 84100, 61200, 45300, 34200, 26400, 20800, 16700]),
      [100773, 87987, 79950, 71890, 63388, 56919, 49466, 43086, 35940],
      0,
    ));
  it("2 players: second prize + (first − second) × chip share", () => close(icm([7000, 3000], [100, 60]), [60 + 40 * 0.7, 60 + 40 * 0.3], 9));
  it("payouts beyond the number of players are ignored", () => {
    const r = icm([5000, 3000, 2000], [50, 30, 20, 10, 5]);
    close(r, [38.39, 32.75, 28.86]);
    expect(r.reduce((a, b) => a + b)).toBeCloseTo(100, 9);
  });
});

describe("chipChop", () => {
  it("everyone gets the smallest prize, the rest goes by chips", () => close(chipChop([5000, 3000, 2000], [50, 30, 20]), [20 + 40 * 0.5, 20 + 40 * 0.3, 20 + 40 * 0.2], 9));
  it("on the bubble the smallest prize is $0", () => close(chipChop([4000, 3000, 2000, 1000], [50, 30, 20]), [40, 30, 20, 10], 9));
});
