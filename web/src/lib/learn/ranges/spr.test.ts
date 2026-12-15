import { describe, expect, it } from "vitest";
import raw from "@/content/learn/ranges/spr-bb-defense.json";
import { fromSpr } from "../../../../scripts/ranges-import-spr.mjs";
import type { Chart } from "./model";

const charts = fromSpr(raw) as Chart[];
const find = (stack: number, villain: string) => charts.find((c) => c.stack === stack && c.villain === villain)!;

describe("fromSpr", () => {
  it("12 charts: BB vs UTG, UTG1, LJ (from MP), HJ, CO, BTN at 40 and 25bb; vs 2.5bb and 35bb dropped", () => {
    expect(charts).toHaveLength(12);
    for (const c of charts) {
      expect([c.hero, c.situation, c.source]).toEqual(["BB", "vsOpen", "spr"]);
      expect([40, 25]).toContain(c.stack);
    }
    expect(charts.map((c) => `${c.stack}${c.villain}`).sort()).toEqual(
      ["25BTN", "25CO", "25HJ", "25LJ", "25UTG", "25UTG1", "40BTN", "40CO", "40HJ", "40LJ", "40UTG", "40UTG1"],
    );
    expect(find(40, "UTG1").hands).toEqual(find(40, "LJ").hands);
  });
  it("BB vs UTG 40bb (vs 2bb): cells as on the PDF page", () => {
    const c = find(40, "UTG");
    expect(c.hands.AA).toEqual({ raise: 100 });
    expect(c.hands.Q9s).toEqual({ raise: 50, call: 50 });
    expect(c.hands.A9o).toEqual({ call: 100 });   // фолд против сильного рега: колл по умолчанию…
    expect(c.vsReg!.A9o).toEqual({ fold: 100 });  // …фолд против рега
    expect(c.hands.K9o).toBeUndefined();          // колл против любителя: фолд по умолчанию…
    expect(c.vsFish!.K9o).toEqual({ call: 100 }); // …колл против любителя
    expect(c.hands["72o"]).toBeUndefined();
    // counts from the PDF: 3-бет 6, 3-бет/колл 5, колл 86, фолд против рега 13, колл против любителя 15, фолд 44
    expect(Object.keys(c.hands)).toHaveLength(6 + 5 + 86 + 13);
    expect(Object.keys(c.vsReg!)).toHaveLength(13);
    expect(Object.keys(c.vsFish!)).toHaveLength(15);
  });
  it("push → allin", () => {
    const c = find(25, "BTN");
    expect(Object.values(c.hands).some((m) => m!.allin === 100)).toBe(true);
  });
});
