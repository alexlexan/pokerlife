import { describe, expect, it } from "vitest";
import gto from "@/content/learn/ranges/gto.json";
import rules from "@/content/learn/ranges/amateur.json";
import spr from "@/content/learn/ranges/spr.json";
import { amateur, buildCharts, fromGto, quarters } from "../../../../scripts/ranges-import-spr.mjs";
import { totals, type Chart } from "./model";

const charts = fromGto(gto) as Chart[];
const open = (hero: string, stack = 100) => charts.find((c) => c.hero === hero && c.stack === stack)!;

describe("quarters", () => {
  it("rounds shares to 25% by largest remainder, the rest folds; a tiny share is a fold", () => {
    expect(quarters({ limp: 0.7973, raise: 0.2027 })).toEqual({ raise: 25, limp: 75 });
    expect(quarters({ raise: 0.62 })).toEqual({ raise: 50, fold: 50 });
    expect(quarters({ raise: 1 })).toEqual({ raise: 100 });
    expect(quarters({ limp: 0.1 })).toBeNull();
  });
});

describe("fromGto", () => {
  it("100, 40 and 25bb opens for UTG…SB, SB at 15bb, with the solver's open size", () => {
    expect(charts.map((c) => [c.stack, c.hero, c.raiseTo])).toEqual([
      [100, "UTG", 2.1], [100, "UTG1", 2.1], [100, "LJ", 2.1], [100, "HJ", 2.1], [100, "CO", 2.2], [100, "BTN", 2.5], [100, "SB", 3.5],
      [40, "UTG", 2], [40, "UTG1", 2], [40, "LJ", 2], [40, "HJ", 2], [40, "CO", 2], [40, "BTN", 2.1], [40, "SB", 3],
      [25, "UTG", 2], [25, "UTG1", 2], [25, "LJ", 2], [25, "HJ", 2], [25, "CO", 2], [25, "BTN", 2], [25, "SB", 3],
      [15, "SB", 2.5],
    ]);
    for (const c of charts) expect([c.situation, c.source]).toEqual(["open", "gto"]);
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
    expect(all).toHaveLength(60 + 22);
    const opens = all.filter((c) => c.source === "gto");
    expect(opens).toHaveLength(22);
    expect(opens.every((c) => c.amateur)).toBe(true);
    expect(all.filter((c) => c.stack === 40 && c.situation === "open").map((c) => c.hero)).toEqual(["UTG", "UTG1", "LJ", "HJ", "CO", "BTN", "SB"]);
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
  it("40bb opens get the same treatment: narrower, pure, listed hands out", () => {
    const am40 = (hero: string) => amateur(open(hero, 40), rules) as Chart;
    for (const h of ["UTG", "UTG1", "LJ", "HJ", "CO", "BTN"]) expect(totals(am40(h)).raise).toBeLessThan(totals(open(h, 40)).raise);
    expect(open("UTG", 40).hands.ATo).toEqual({ raise: 100 });
    expect(am40("UTG").hands.ATo).toBeUndefined();
    expect(am40("SB").hands.J5o).toBeUndefined();
  });
  it("25bb SB keeps its shoves (22, A9o all-in) and drops the trash", () => {
    const sb = amateur(open("SB", 25), rules) as Chart;
    expect(sb.hands["22"]).toEqual({ allin: 100 });
    expect(sb.hands.A9o).toEqual({ allin: 100 });
    expect(sb.hands.J4o).toBeUndefined();
  });
  it("15bb SB: 22 and A2o shove, AA limp-raises, KJs raises, trash limps fold", () => {
    const sb = amateur(open("SB", 15), rules) as Chart;
    expect(sb.hands["22"]).toEqual({ allin: 100 });
    expect(sb.hands.A2o).toEqual({ allin: 100 });
    expect(sb.hands.AA).toEqual({ raise: 100 });
    expect(sb.hands.KJs).toEqual({ raise: 100 });
    expect(open("SB", 15).hands.J4o).toEqual({ limp: 100 });
    expect(sb.hands.J4o).toBeUndefined();
    expect(sb.hands["72o"]).toBeUndefined();
  });
  it("SB keeps the solver's mixes, only trash offsuit folds", () => {
    expect(am("SB").hands.AA).toEqual(open("SB").hands.AA);
    expect(am("SB").hands.J5o).toBeUndefined();
    expect(open("SB").hands.J5o).toBeDefined();
  });
});
