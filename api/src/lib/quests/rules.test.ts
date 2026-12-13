import { describe, it, expect } from "vitest";
import { QUEST_KEYS, achievementByKey } from "../achievements/catalog";
import { GAME_SLUGS } from "./learn-refs";
import { DAILY_CAP, dedupeRef, fanStreak, isNight, isQuestKey, mskDayNumber, prevDay, questTarget, type RefContext } from "./rules";

const ctx: RefContext = {
  posts: new Set(["p1"]),
  streams: new Map<string, number | null>([["s1", 1765000000000], ["s2", null]]),
  festivals: new Set(["f1"]),
  games: new Set(["omaha"]),
  terms: new Set(["nuts"]),
};
const day = new Date("2026-12-13T10:00:00Z"); // 13:00 MSK
const night = new Date("2026-12-12T23:30:00Z"); // 02:30 MSK, Dec 13

describe("dedupeRef", () => {
  it("reader, rules, terms: the ref itself when it exists", () => {
    expect(dedupeRef("reader", "p1", ctx, day)).toEqual({ dedupe: "p1" });
    expect(dedupeRef("reader", "p9", ctx, day)).toEqual({ status: "invalid" });
    expect(dedupeRef("all-rules", "omaha", ctx, day)).toEqual({ dedupe: "omaha" });
    expect(dedupeRef("glossary", "kicker", ctx, day)).toEqual({ status: "invalid" });
  });
  it("viewer: one count per broadcast (channel + start); no start → per MSK date", () => {
    expect(dedupeRef("viewer", "s1", ctx, day)).toEqual({ dedupe: "s1@1765000000000" });
    expect(dedupeRef("viewer", "s2", ctx, day)).toEqual({ dedupe: "s2@2026-12-13" });
    expect(dedupeRef("viewer", "s3", ctx, day)).toEqual({ status: "not_live" });
  });
  it("fan-live: festival + MSK date", () => {
    expect(dedupeRef("fan-live", "f1", ctx, day)).toEqual({ dedupe: "f1:2026-12-13" });
    expect(dedupeRef("fan-live", "f1", ctx, new Date("2026-12-12T21:30:00Z"))).toEqual({ dedupe: "f1:2026-12-13" }); // 00:30 MSK
    expect(dedupeRef("fan-live", "f2", ctx, day)).toEqual({ status: "not_live" });
  });
  it("night: 02:00–06:00 MSK on a live stream or festival; one per MSK date", () => {
    expect(dedupeRef("night-session", "s:s1", ctx, night)).toEqual({ dedupe: "2026-12-13" });
    expect(dedupeRef("night-session", "f:f1", ctx, night)).toEqual({ dedupe: "2026-12-13" });
    expect(dedupeRef("night-session", "s:s1", ctx, day)).toEqual({ status: "not_night" });
    expect(dedupeRef("night-session", "f:f9", ctx, night)).toEqual({ status: "not_live" });
    expect(dedupeRef("night-session", "x:s1", ctx, night)).toEqual({ status: "invalid" });
    expect(dedupeRef("night-session", "s:s1", ctx, new Date("2026-12-13T03:00:00Z"))).toEqual({ status: "not_night" }); // 06:00
  });
});

describe("helpers", () => {
  it("night hours and MSK days", () => {
    expect([new Date("2026-12-12T22:59:00Z"), new Date("2026-12-12T23:00:00Z"), new Date("2026-12-13T02:59:00Z")].map(isNight))
      .toEqual([false, true, true]);
    expect(mskDayNumber(new Date("2026-12-31T21:30:00Z"))).toBe(20270101);
    expect(prevDay("2026-03-01", 1)).toBe("2026-02-28");
    expect(prevDay("2026-01-01", 2)).toBe("2025-12-30");
  });
  it("streak: today + yesterday + the day before", () => {
    expect([fanStreak(false, true), fanStreak(true, false), fanStreak(true, true)]).toEqual([1, 2, 3]);
  });
  it("target: the next tier, or the last once all are reached", () => {
    const reader = achievementByKey("reader")!;
    expect([0, 1, 2, 3].map((tier) => questTarget(reader, tier))).toEqual([20, 100, 500, 500]);
  });
  it("a cap for every quest (owner amendment: reader 30, viewer 6, fan-live 3, night 1, rules 10, glossary 40)", () => {
    expect(DAILY_CAP).toEqual({ reader: 30, viewer: 6, "fan-live": 3, "night-session": 1, "all-rules": 10, glossary: 40 });
    expect(Object.keys(DAILY_CAP).sort()).toEqual([...QUEST_KEYS].sort());
    expect(QUEST_KEYS.every(isQuestKey)).toBe(true);
    expect(isQuestKey("mix-player")).toBe(false);
    expect(isQuestKey("toString")).toBe(false);
  });
  it("«Все правила» ends at every game", () => {
    expect(achievementByKey("all-rules")!.tiers.at(-1)!.threshold).toBe(GAME_SLUGS.length);
  });
});
