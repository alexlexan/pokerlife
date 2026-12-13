import { describe, it, expect } from "vitest";
import { QUEST_KEYS, achievementByKey } from "../achievements/catalog";
import { GAME_SLUGS } from "./learn-refs";
import { DAILY_CAP, DWELL_SEC, PACE_BANK, dedupeRef, nightStep, pendingRef, paceStart, paceTake, paceWait, fanStreak, isNight, isQuestKey, prevDay, questTarget, utcDayNumber, type RefContext } from "./rules";

const ctx: RefContext = {
  posts: new Set(["p1"]),
  streams: new Map<string, number | null>([["s1", 1765000000000], ["s2", null]]),
  festivals: new Set(["f1"]),
  games: new Set(["omaha"]),
  terms: new Set(["nuts"]),
};
const day = new Date("2026-12-13T10:00:00Z");
const night = new Date("2026-12-13T02:30:00Z");

describe("dedupeRef", () => {
  it("reader, rules, terms: the ref itself when it exists", () => {
    expect(dedupeRef("reader", "p1", ctx, day)).toEqual({ dedupe: "p1" });
    expect(dedupeRef("reader", "p9", ctx, day)).toEqual({ status: "invalid" });
    expect(dedupeRef("all-rules", "omaha", ctx, day)).toEqual({ dedupe: "omaha" });
    expect(dedupeRef("glossary", "kicker", ctx, day)).toEqual({ status: "invalid" });
  });
  it("viewer: one count per broadcast (channel + start); no start → per UTC date", () => {
    expect(dedupeRef("viewer", "s1", ctx, day)).toEqual({ dedupe: "s1@1765000000000" });
    expect(dedupeRef("viewer", "s2", ctx, day)).toEqual({ dedupe: "s2@2026-12-13" });
    expect(dedupeRef("viewer", "s3", ctx, day)).toEqual({ status: "not_live" });
  });
  it("fan-live: festival + UTC date", () => {
    expect(dedupeRef("fan-live", "f1", ctx, day)).toEqual({ dedupe: "f1:2026-12-13" });
    expect(dedupeRef("fan-live", "f1", ctx, new Date("2026-12-13T23:59:59.999Z"))).toEqual({ dedupe: "f1:2026-12-13" });
    expect(dedupeRef("fan-live", "f1", ctx, new Date("2026-12-14T00:00:00Z"))).toEqual({ dedupe: "f1:2026-12-14" });
    expect(dedupeRef("fan-live", "f2", ctx, day)).toEqual({ status: "not_live" });
  });
  it("night: 02:00–06:00 UTC on a live stream or festival; one per UTC date", () => {
    expect(dedupeRef("night-session", "s:s1", ctx, night)).toEqual({ dedupe: "2026-12-13" });
    expect(dedupeRef("night-session", "f:f1", ctx, night)).toEqual({ dedupe: "2026-12-13" });
    expect(dedupeRef("night-session", "s:s1", ctx, day)).toEqual({ status: "not_night" });
    expect(dedupeRef("night-session", "f:f9", ctx, night)).toEqual({ status: "not_live" });
    expect(dedupeRef("night-session", "x:s1", ctx, night)).toEqual({ status: "invalid" });
    expect(dedupeRef("night-session", "s:s1", ctx, new Date("2026-12-13T06:00:00Z"))).toEqual({ status: "not_night" }); // 06:00
  });
});

describe("dedupeRef — attacks with refs of another kind", () => {
  it("a stream / festival / game / term id as a post, a post id as a stream: never counted", () => {
    expect(dedupeRef("reader", "s1", ctx, day)).toEqual({ status: "invalid" });
    expect(dedupeRef("reader", "f1", ctx, day)).toEqual({ status: "invalid" });
    expect(dedupeRef("viewer", "p1", ctx, day)).toEqual({ status: "not_live" });
    expect(dedupeRef("fan-live", "s1", ctx, day)).toEqual({ status: "not_live" });
    expect(dedupeRef("all-rules", "nuts", ctx, day)).toEqual({ status: "invalid" });
    expect(dedupeRef("glossary", "omaha", ctx, day)).toEqual({ status: "invalid" });
  });
  it("night: a festival id behind s:, a stream id behind f:, no prefix, an empty id, a nested prefix", () => {
    for (const ref of ["s:f1", "f:s1", "s1", "s:", "f:", "s:s:s1", "S:s1"]) {
      expect("status" in dedupeRef("night-session", ref, ctx, night)).toBe(true);
    }
  });
  it("odd casing of a valid ref is another ref (ids and slugs are case-sensitive)", () => {
    expect(dedupeRef("reader", "P1", ctx, day)).toEqual({ status: "invalid" });
    expect(dedupeRef("all-rules", "Omaha", ctx, day)).toEqual({ status: "invalid" });
    expect(dedupeRef("viewer", "S1", ctx, day)).toEqual({ status: "not_live" });
  });
});

describe("helpers", () => {
  it("night hours and UTC days", () => {
    expect([new Date("2026-12-13T01:59:00Z"), new Date("2026-12-13T02:00:00Z"), new Date("2026-12-13T05:59:00Z")].map(isNight))
      .toEqual([false, true, true]);
    expect(utcDayNumber(new Date("2026-12-31T23:30:00Z"))).toBe(20261231);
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
  it("attack: night marks at 05:59:59.999 count, at 06:00:00 UTC they don't; 01:59:59 doesn't either", () => {
    expect(dedupeRef("night-session", "s:s1", ctx, new Date("2026-12-13T05:59:59.999Z"))).toEqual({ dedupe: "2026-12-13" });
    expect(dedupeRef("night-session", "s:s1", ctx, new Date("2026-12-13T06:00:00.000Z"))).toEqual({ status: "not_night" });
    expect(dedupeRef("night-session", "s:s1", ctx, new Date("2026-12-13T01:59:59.999Z"))).toEqual({ status: "not_night" });
  });
  it("attack: the cap day turns at 00:00 UTC", () => {
    expect(utcDayNumber(new Date("2026-12-13T23:59:59.999Z"))).toBe(20261213);
    expect(utcDayNumber(new Date("2026-12-14T00:00:00.000Z"))).toBe(20261214);
  });
  it("«Все правила» ends at every game", () => {
    expect(achievementByKey("all-rules")!.tiers.at(-1)!.threshold).toBe(GAME_SLUGS.length);
  });
});

describe("pace (token bucket in paceAt)", () => {
  const t0 = new Date("2026-12-13T10:00:00Z");
  const at = (s: number) => new Date(t0.getTime() + s * 1000);
  it("dwell numbers live in the catalog: reader 15 s, viewer 120, fan-live 60, night 300, rules 20, glossary 5", () => {
    expect(DWELL_SEC).toEqual({ reader: 15, viewer: 120, "fan-live": 60, "night-session": 300, "all-rules": 20, glossary: 5 });
    expect(PACE_BANK).toBe(3);
  });
  it("a first take gives no slot: the first mark needs one full dwell after «Взять»", () => {
    let p: Date | null = paceStart(t0);
    expect(paceTake("reader", p, t0)).toBeNull();
    expect(paceTake("reader", p, at(14.9))).toBeNull();
    expect(paceWait("reader", p, at(1))).toBe(14);
    p = paceTake("reader", p, at(15));
    expect(p).not.toBeNull();
    expect(paceTake("reader", p, at(29.9))).toBeNull();
    expect(paceWait("reader", p, at(29.9))).toBe(1);
    p = paceTake("reader", p, at(30));
    expect(p).not.toBeNull();
  });
  it("attack: «Ночная сессия» taken at 02:00 can't be marked before 02:05", () => {
    const two = new Date("2026-12-13T02:00:00Z");
    const p = paceStart(two);
    expect(paceTake("night-session", p, two)).toBeNull();
    expect(paceTake("night-session", p, new Date(two.getTime() + 299_000))).toBeNull();
    expect(paceWait("night-session", p, two)).toBe(300);
    expect(paceTake("night-session", p, new Date(two.getTime() + 300_000))).not.toBeNull();
  });
  it("no paceAt yet (taken before the column existed) = one slot", () => {
    const p = paceTake("reader", null, t0);
    expect(p).not.toBeNull();
    expect(paceTake("reader", p, t0)).toBeNull();
  });
  it("attack: a script burns at most the bank at once, then one mark per dwell", () => {
    let p: Date | null = paceStart(t0);
    const later = at(3600); // an hour idle: still only 3 banked
    let n = 0;
    for (let i = 0; i < 40; i++) {
      const next = paceTake("glossary", p, later);
      if (!next) break;
      p = next;
      n++;
    }
    expect(n).toBe(PACE_BANK);
    // 40 marks a day need ≥ (40 − 3) × 5 s of wall time
    let t = 3600;
    while (n < 40) {
      const next = paceTake("glossary", p, at(t));
      if (next) { p = next; n++; } else t += 1;
    }
    expect(t - 3600).toBeGreaterThanOrEqual((40 - PACE_BANK) * 5);
  });
  it("an honest reader (a post every 15+ s, network jitter) never hits too_fast", () => {
    let p: Date | null = paceStart(t0);
    for (let i = 1; i <= 30; i++) {
      const jitter = i % 2 ? 0.9 : -0.9; // arrival times wobble around the 15 s dwell
      // the tracker starts once the take is seen (≈1 s after «Взять»), so marks arrive at 1 s + i × 15.2 s ± jitter
      p = paceTake("reader", p, at(1 + i * 15.2 + jitter));
      expect(p).not.toBeNull();
    }
  });
});

describe("nightStep («Ночная сессия»: a pending start, then a mark 5 minutes later)", () => {
  const at = new Date("2026-12-13T02:30:00Z");
  const ago = (s: number) => new Date(at.getTime() - s * 1000);
  it("no start, a start from another night or from the day before the window → start", () => {
    expect(pendingRef("s:s1")).toBe("pending:s:s1");
    expect(nightStep(null, at)).toEqual({ step: "start" });
    expect(nightStep(ago(86_400), at)).toEqual({ step: "start" });
    expect(nightStep(ago(3600), at)).toEqual({ step: "start" }); // 01:30: before the window
    expect(nightStep(new Date(at.getTime() + 1000), at)).toEqual({ step: "start" }); // a start in the future
  });
  it("sooner than dwellSec → wait with the seconds left; dwellSec or later the same night → count", () => {
    expect(nightStep(ago(1), at)).toEqual({ step: "wait", retryIn: 299 });
    expect(nightStep(ago(299.5), at)).toEqual({ step: "wait", retryIn: 1 });
    expect(nightStep(ago(300), at)).toEqual({ step: "count" });
    expect(nightStep(ago(1800), at)).toEqual({ step: "count" });
  });
});
