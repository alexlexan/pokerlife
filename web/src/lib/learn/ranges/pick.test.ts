import { describe, expect, it } from "vitest";
import type { Chart, Position, Spot, Stack } from "./model";
import { closestSpot, nearestHero, nearestOpener, withHero, withSituation, withStack } from "./pick";

const vs = (stack: Stack, hero: Position, villain: Position): Chart => ({ stack, situation: "vsOpen", hero, villain, hands: {}, source: "spr" });
const open = (stack: Stack, hero: Position): Chart => ({ stack, situation: "open", hero, hands: {}, source: "pokerlife" });
// fake data: BB vs every opener and CO vs UTG/HJ at 25bb, BB vs UTG/BTN at 40bb, opens at 15bb for UTG…BTN
const CHARTS: Chart[] = [
  ...(["UTG", "UTG1", "LJ", "HJ", "CO", "BTN"] as const).map((v) => vs(25, "BB", v)),
  vs(25, "CO", "UTG"),
  vs(25, "CO", "HJ"),
  vs(40, "BB", "UTG"),
  vs(40, "BB", "BTN"),
  ...(["UTG", "UTG1", "LJ", "HJ", "CO", "BTN"] as const).map((h) => open(15, h)),
];
const bbVsBtn: Spot = { stack: 25, situation: "vsOpen", hero: "BB", villain: "BTN" };

describe("pick", () => {
  it("nearestHero: keeps the hero, else the nearest seat, a tie to the later one", () => {
    expect(nearestHero(["UTG", "BTN"], "BTN")).toBe("BTN");
    expect(nearestHero(["UTG", "LJ", "BTN"], "BB")).toBe("BTN");
    expect(nearestHero(["UTG1", "HJ"], "LJ")).toBe("HJ");
    expect(nearestHero([], "BB")).toBeUndefined();
  });
  it("nearestOpener: keeps the opener, else the nearest seat (a tie to the earlier); none → the latest before the hero", () => {
    expect(nearestOpener(["UTG", "HJ", "BTN"], "BB", "HJ")).toBe("HJ");
    expect(nearestOpener(["UTG", "HJ", "BTN"], "BB")).toBe("BTN");
    expect(nearestOpener(["UTG", "HJ", "BTN"], "BB", "CO")).toBe("HJ");
    expect(nearestOpener(["UTG", "HJ"], "CO", "BTN")).toBe("HJ");
    expect(nearestOpener(["LJ", "HJ"], "CO", "UTG")).toBe("LJ");
    expect(nearestOpener([], "CO", "UTG")).toBeUndefined();
  });
  it("withHero: keeps the opener when the new hero has a chart against it", () => {
    expect(withHero(CHARTS, { ...bbVsBtn, villain: "HJ" }, "CO")).toEqual({ ...bbVsBtn, hero: "CO", villain: "HJ" });
    expect(withHero(CHARTS, bbVsBtn, "CO")).toEqual({ ...bbVsBtn, hero: "CO", villain: "HJ" });
    expect(withHero(CHARTS, { ...bbVsBtn, hero: "CO", villain: "UTG" }, "BB")).toEqual({ ...bbVsBtn, villain: "UTG" });
    expect(withHero(CHARTS, bbVsBtn, "SB")).toBeNull();
    expect(withHero(CHARTS, { stack: 15, situation: "open", hero: "CO" }, "UTG")).toEqual({ stack: 15, situation: "open", hero: "UTG" });
  });
  it("withStack and withSituation: keep hero and opener when possible", () => {
    expect(withStack(CHARTS, bbVsBtn, 40)).toEqual({ ...bbVsBtn, stack: 40 });
    expect(withStack(CHARTS, { ...bbVsBtn, villain: "CO" }, 40)).toEqual({ ...bbVsBtn, stack: 40 });
    expect(withStack(CHARTS, { ...bbVsBtn, villain: "UTG1" }, 40)).toEqual({ ...bbVsBtn, stack: 40, villain: "UTG" });
    expect(withStack(CHARTS, { ...bbVsBtn, hero: "CO", villain: "HJ" }, 40)).toEqual({ ...bbVsBtn, stack: 40 });
    expect(withStack(CHARTS, bbVsBtn, 100)).toBeNull();
    expect(withSituation(CHARTS, bbVsBtn, "open")).toEqual({ stack: 15, situation: "open", hero: "BTN" });
    expect(withSituation(CHARTS, { ...bbVsBtn, hero: "CO", villain: "HJ" }, "open")).toEqual({ stack: 15, situation: "open", hero: "CO" });
    expect(withSituation(CHARTS, { stack: 15, situation: "open", hero: "CO" }, "vsOpen")).toEqual({ ...bbVsBtn, hero: "CO", villain: "HJ" });
    expect(closestSpot([], bbVsBtn)).toBeNull();
  });
});
