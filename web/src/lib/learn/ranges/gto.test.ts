import { describe, expect, it } from "vitest";
import gto from "@/content/learn/ranges/gto.json";
import spr from "@/content/learn/ranges/spr.json";
import { buildCharts, fromGto, quarters } from "../../../../scripts/ranges-import-spr.mjs";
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
  it("buildCharts adds them to the SPR charts", () => {
    const all = buildCharts(spr, gto) as Chart[];
    expect(all).toHaveLength(54 + 7);
    expect(all.slice(0, 7).map((c) => c.hero)).toEqual(["UTG", "UTG1", "LJ", "HJ", "CO", "BTN", "SB"]);
  });
});
