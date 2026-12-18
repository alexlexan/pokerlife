// web/src/lib/learn/strategy/chart-facts.test.ts — open share and size come from charts.json.
import { describe, expect, it } from "vitest";
import { openShare, raiseTo } from "./chart-facts";

// Numbers from charts.json (amateur), 2026-12-18: UTG 14.0 · HJ 25.2 · CO 34.5 · BTN 46.0.
describe("chart facts — what the charts page shows (charts.json, amateur)", () => {
  it("open share by position at 100bb", () => {
    expect(openShare(100, "UTG")).toBe(14);
    expect(openShare(100, "HJ")).toBe(25);
    expect(openShare(100, "CO")).toBe(35);
    expect(openShare(100, "BTN")).toBe(46);
  });
  it("open size", () => {
    expect(raiseTo(100, "UTG")).toBe(2.1);
    expect(raiseTo(100, "BTN")).toBe(2.5);
  });
  it("throws where the chart has limps (SB at 100bb: ~8% raise + limps)", () => {
    expect(() => openShare(100, "SB")).toThrow(/limps/);
  });
  it("throws on a spot with no chart", () => {
    expect(() => openShare(100, "BB" as never)).toThrow(/no chart/);
  });
});
