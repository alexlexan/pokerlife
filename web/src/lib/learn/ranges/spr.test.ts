import { describe, expect, it } from "vitest";
import raw from "@/content/learn/ranges/spr.json";
import { fromSpr } from "../../../../scripts/ranges-import-spr.mjs";
import type { Chart } from "./model";

const charts = fromSpr(raw) as Chart[];
const find = (stack: number, hero: string, villain?: string) =>
  charts.find((c) => c.stack === stack && c.hero === hero && c.villain === villain)!;

describe("fromSpr", () => {
  it("60 charts: vs opens at 40/25bb for UTG1…BB, opens at 15bb for UTG…BTN; all from SPR", () => {
    expect(charts).toHaveLength(60);
    for (const c of charts) {
      expect(c.source).toBe("spr");
      expect([40, 25, 15]).toContain(c.stack);
    }
    const heroes = (stack: number) => [...new Set(charts.filter((c) => c.stack === stack).map((c) => c.hero))];
    expect(heroes(40)).toEqual(["UTG1", "LJ", "HJ", "CO", "BTN", "SB", "BB"]);
    expect(heroes(25)).toEqual(["UTG1", "LJ", "HJ", "CO", "BTN", "SB", "BB"]);
    expect(heroes(15)).toEqual(["UTG", "UTG1", "LJ", "HJ", "CO", "BTN"]);
    expect(charts.filter((c) => c.stack === 15).every((c) => c.situation === "open" && c.calcStack === 12)).toBe(true);
  });
  it("exact-stack charts win; 30bb charts fill 40 and 25 with calcStack", () => {
    expect(find(40, "BB", "UTG").calcStack).toBeUndefined();
    expect(find(25, "SB", "HJ").calcStack).toBeUndefined();
    expect(find(40, "SB", "HJ").calcStack).toBeUndefined(); // SB has its own 40bb (Chip EV) pages
    expect(find(40, "SB", "UTG").hands.A3s).toEqual({ raise: 50, call: 50 }); // 3-бет / фолд против рега
    expect(find(40, "SB", "UTG").vsReg!.A3s).toEqual({ raise: 50, fold: 50 });
    expect(find(40, "BTN", "CO").calcStack).toBe(30);
    expect(find(25, "BTN", "CO").hands).toEqual(find(40, "BTN", "CO").hands);
  });
  it("EP = UTG, MP = UTG1; a missing opener copies the nearest earlier one", () => {
    expect(find(25, "BB", "LJ").hands).toEqual(find(25, "BB", "UTG1").hands); // SPR «MP» → UTG1, LJ filled
    expect(find(25, "SB", "LJ").hands).toEqual(find(25, "SB", "UTG").hands); // SB vs EP only
    expect(find(40, "BTN", "UTG1").hands).toEqual(find(40, "BTN", "UTG").hands);
    expect(find(15, "LJ").hands).toEqual(find(15, "UTG1").hands); // no LJ push/fold chart
  });
  it("BB vs UTG 40bb: cells and layers as on the PDF page", () => {
    const c = find(40, "BB", "UTG");
    expect(c.hands.AA).toEqual({ raise: 100 });
    expect(c.hands.Q9s).toEqual({ raise: 50, call: 50 });
    expect(c.hands.A9o).toEqual({ call: 100 }); // фолд против сильного рега: колл по умолчанию…
    expect(c.vsReg!.A9o).toEqual({ fold: 100 }); // …фолд против рега
    expect(c.hands.K9o).toBeUndefined(); // колл против любителя: фолд по умолчанию…
    expect(c.vsFish!.K9o).toEqual({ call: 100 }); // …колл против любителя
    expect(Object.keys(c.vsReg!)).toHaveLength(13);
    expect(Object.keys(c.vsFish!)).toHaveLength(15);
  });
  it("quarter shares survive (BTN vs CO: AJo push/3-bet), open raise = «рейз 2», push = allin", () => {
    expect(find(25, "BTN", "CO").hands.AJo).toEqual({ allin: 50, raise: 50 });
    expect(find(15, "BTN").hands.AA).toEqual({ raise: 100 });
    expect(find(15, "BTN").hands.A2o).toEqual({ allin: 100 });
    const quarters = charts.flatMap((c) => Object.values(c.hands)).some((m) => Object.values(m!).includes(25));
    expect(quarters).toBe(true);
  });
});
