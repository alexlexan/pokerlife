import { describe, expect, it } from "vitest";
import { hasLayer, isMix, mainAction, mixOf, totals, type Chart } from "./model";

const chart: Chart = {
  stack: 25, situation: "vsOpen", hero: "BB", villain: "BTN", source: "spr",
  hands: { AA: { raise: 100 }, AJo: { allin: 40, call: 35, fold: 25 }, K9o: { call: 100 } },
  vsFish: { "72o": { call: 100 } },
  vsReg: { K9o: { fold: 100 } },
};

describe("model", () => {
  it("mixOf: the chart's mix, a missing hand folds, layers override per opponent", () => {
    expect(mixOf(chart, "AJo")).toEqual({ allin: 40, call: 35, fold: 25 });
    expect(mixOf(chart, "72o")).toEqual({ fold: 100 });
    expect(mixOf(chart, "72o", "fish")).toEqual({ call: 100 });
    expect(mixOf(chart, "K9o", "reg")).toEqual({ fold: 100 });
    expect(mixOf(chart, "K9o", "fish")).toEqual({ call: 100 });
  });
  it("mainAction: the biggest share; a tie goes to the more aggressive action", () => {
    expect(mainAction({ allin: 40, call: 35, fold: 25 })).toBe("allin");
    expect(mainAction({ call: 50, fold: 50 })).toBe("call");
    expect(mainAction({ raise: 50, call: 50 })).toBe("raise");
    expect(mainAction({})).toBe("fold");
    expect(mainAction({ call: 0, fold: 0 })).toBe("fold");
  });
  it("totals: combos per action, 1326 in all; simple = every hand to its main action", () => {
    const t = totals(chart);
    expect(t.raise).toBeCloseTo(6);
    expect(t.allin).toBeCloseTo(12 * 0.4);
    expect(t.call).toBeCloseTo(12 * 0.35 + 12);
    expect(Object.values(t).reduce((a, b) => a + b, 0)).toBeCloseTo(1326);
    const s = totals(chart, "default", true);
    expect(s.allin).toBe(12);
    expect(s.call).toBe(12);
  });
  it("hasLayer and isMix", () => {
    expect(hasLayer(chart, "fish")).toBe(true);
    expect(hasLayer({ ...chart, vsReg: undefined }, "reg")).toBe(false);
    expect(hasLayer(chart, "default")).toBe(true);
    expect(isMix({ call: 50, fold: 50 })).toBe(true);
    expect(isMix({ call: 50, fold: 40 })).toBe(false);
    expect(isMix({ call: 100, bet: 0 } as never)).toBe(false);
  });
});
