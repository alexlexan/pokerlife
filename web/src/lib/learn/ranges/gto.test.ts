import { describe, expect, it } from "vitest";
import gto from "@/content/learn/ranges/gto.json";
import rules from "@/content/learn/ranges/amateur.json";
import spr from "@/content/learn/ranges/spr.json";
import { amateur, buildCharts, fromGto, quarters } from "../../../../scripts/ranges-import-spr.mjs";
import { totals, type Chart } from "./model";

const charts = fromGto(gto) as Chart[];
const open = (hero: string) => charts.find((c) => c.hero === hero)!;

describe("quarters", () => {
  it("rounds shares to 25% by largest remainder, the rest folds; a tiny share is a fold", () => {
    expect(quarters({ limp: 0.7973, raise: 0.2027 })).toEqual({ raise: 25, limp: 75 });
    expect(quarters({ raise: 0.62 })).toEqual({ raise: 50, fold: 50 });
    expect(quarters({ raise: 1 })).toEqual({ raise: 100 });
    expect(quarters({ limp: 0.1 })).toBeNull();
  });
});

describe("fromGto", () => {
  it("100bb opens for UTG…SB with the solver's open size", () => {
    expect(charts.map((c) => [c.hero, c.raiseTo])).toEqual([
      ["UTG", 2.1], ["UTG1", 2.1], ["LJ", 2.1], ["HJ", 2.1], ["CO", 2.2], ["BTN", 2.5], ["SB", 3.5],
    ]);
    for (const c of charts) expect([c.stack, c.situation, c.source]).toEqual([100, "open", "gto"]);
  });
  it("rounded ranges stay within a point of the solver's (UTG 16.9%, BTN 54.4%)", () => {
    expect((totals(open("UTG")).raise / 1326) * 100).toBeCloseTo(16.9, 0);
    expect((totals(open("BTN")).raise / 1326) * 100).toBeCloseTo(54.4, 0);
  });
  it("SB limps most hands as in the solution: AA limp 75 / raise 25, 72o folds", () => {
    expect(open("SB").hands.AA).toEqual({ raise: 25, limp: 75 });
    expect(open("SB").hands["72o"]).toBeUndefined();
    expect((totals(open("SB")).limp / 1326) * 100).toBeGreaterThan(75);
  });
  it("buildCharts adds their amateur versions to the SPR charts", () => {
    const all = buildCharts(spr, gto, rules) as Chart[];
    expect(all).toHaveLength(54 + 7);
    expect(all.slice(0, 7).map((c) => [c.hero, c.amateur])).toEqual(
      ["UTG", "UTG1", "LJ", "HJ", "CO", "BTN", "SB"].map((h) => [h, true]),
    );
  });
});

describe("amateur", () => {
  const am = (hero: string) => amateur(open(hero), rules) as Chart;
  it("opens become pure: ≥75% raise → always, less → fold; listed hands fold", () => {
    expect(open("UTG").hands.A2s).toEqual({ raise: 50, fold: 50 });
    expect(am("UTG").hands.A2s).toBeUndefined();
    expect(open("UTG").hands.K9s).toEqual({ raise: 100 });
    expect(am("UTG").hands.K9s).toBeUndefined(); // weak suited king from UTG
    expect(am("UTG").hands.AA).toEqual({ raise: 100 });
    for (const c of ["UTG", "UTG1", "LJ", "HJ", "CO", "BTN"].map(am))
      for (const m of Object.values(c.hands)) expect(m).toEqual({ raise: 100 });
  });
  it("each open is narrower than the solver's, BTN 54% → 46%", () => {
    for (const h of ["UTG", "UTG1", "LJ", "HJ", "CO", "BTN"]) expect(totals(am(h)).raise).toBeLessThan(totals(open(h)).raise);
    expect((totals(am("BTN")).raise / 1326) * 100).toBeCloseTo(46, 0);
  });
  it("SB keeps the solver's mixes, only trash offsuit folds", () => {
    expect(am("SB").hands.AA).toEqual(open("SB").hands.AA);
    expect(am("SB").hands.J5o).toBeUndefined();
    expect(open("SB").hands.J5o).toBeDefined();
  });
});
