// api/src/lib/achievements/notice.test.ts
import { describe, it, expect } from "vitest";
import { achievementByKey } from "./catalog";
import { nextGoal, noticeLevel, pointsBetween } from "./notice";

const A = (key: string) => achievementByKey(key)!;

describe("noticeLevel", () => {
  it("bronze quiet, silver shine, gold of a multi-step one a moment", () => {
    expect(noticeLevel(A("bullseye"), 1)).toBe("quiet");
    expect(noticeLevel(A("bullseye"), 2)).toBe("shine");
    expect(noticeLevel(A("bullseye"), 3)).toBe("moment");
  });
  it("two steps: silver then gold", () => {
    expect(noticeLevel(A("glossary"), 1)).toBe("shine");
    expect(noticeLevel(A("glossary"), 2)).toBe("moment");
  });
  it("one-step standard ones are quiet though their ring is gold (owner 2026-12-14)", () => {
    expect(noticeLevel(A("first-word"), 1)).toBe("quiet");
  });
  it("special and secret ones are always a moment", () => {
    expect(noticeLevel(A("first-1000"), 1)).toBe("moment");
    expect(noticeLevel(A("month-champion"), 1)).toBe("moment");
    expect(noticeLevel(A("run-good"), 1)).toBe("moment");
  });
});

describe("nextGoal", () => {
  it("what is left to the next tier and its medal", () => {
    expect(nextGoal(A("bullseye"), 2, 50)).toEqual({ medal: "gold", left: 150, label: null, labelEn: null });
    expect(nextGoal(A("bullseye"), 1, 10)).toEqual({ medal: "silver", left: 40, label: null, labelEn: null });
  });
  it("at least 1 left; null at the last tier", () => {
    expect(nextGoal(A("bullseye"), 1, 60)).toMatchObject({ left: 1 });
    expect(nextGoal(A("bullseye"), 3, 200)).toBeNull();
    expect(nextGoal(A("first-word"), 1, 1)).toBeNull();
  });
  it("labelled tiers give the label, no count", () => {
    expect(nextGoal(A("month-champion"), 1, 1)).toEqual({ medal: "special", left: null, label: "топ-10", labelEn: "top 10" });
  });
});

describe("pointsBetween", () => {
  it("sums the tiers after `from` up to `to`", () => {
    expect(pointsBetween(A("bullseye"), 0, 1)).toBe(40);
    expect(pointsBetween(A("bullseye"), 1, 3)).toBe(400);
    expect(pointsBetween(A("bullseye"), 2, 2)).toBe(0);
  });
});
