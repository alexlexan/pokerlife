import { describe, it, expect } from "vitest";
import {
  anniversaryReached, anniversaryWindows, championLevel, checkinUpdates, insiderSteps, marketResult, monthsToRun,
  MIN_ACHIEVEMENT_STAKE, monthStartUtc, seasonStart, settleUpdates, shownProgress, utcDate, utcHour, utcMonth, wholeFestivalDone, winnerShare,
} from "./evaluate";

describe("marketResult", () => {
  it("win only when every stake is on the winner; a hedge is a loss; a refund doesn't count", () => {
    expect(marketResult([{ outcomeId: "a", amount: 10 }, { outcomeId: "a", amount: 5 }], "a", false)).toBe("WIN");
    expect(marketResult([{ outcomeId: "a", amount: 10 }, { outcomeId: "b", amount: 5 }], "a", false)).toBe("LOSS");
    expect(marketResult([{ outcomeId: "b", amount: 10 }], "a", false)).toBe("LOSS");
    expect(marketResult([{ outcomeId: "a", amount: 10 }], "a", true)).toBeNull();
    expect(marketResult([{ outcomeId: "a", amount: 10 }], null, false)).toBeNull();
  });
});

describe("winnerShare", () => {
  it("is the winner's part of the whole pool", () => {
    expect(winnerShare([{ outcomeId: "a", amount: 10 }, { outcomeId: "b", amount: 190 }], "a")).toBe(0.05);
    expect(winnerShare([], "a")).toBe(0);
  });
});

describe("settleUpdates", () => {
  it("a win counts, extends the run and checks the specials", () => {
    expect(settleUpdates({ result: "WIN", staked: 500, share: 0.04 }, 2)).toEqual([
      { key: "bullseye", add: 1 }, { key: "sniper", set: 3, current: 3 },
      { key: "big-stake", set: 1 }, { key: "against-crowd", set: 1 }, { key: "run-good", set: 1 },
    ]);
    expect(settleUpdates({ result: "WIN", staked: 499, share: 0.2 }, 0)).toEqual([{ key: "bullseye", add: 1 }, { key: "sniper", set: 1, current: 1 }]);
  });
  it("a loss only resets the run", () => {
    expect(settleUpdates({ result: "LOSS", staked: 900, share: 0.01 }, 7)).toEqual([{ key: "sniper", current: 0 }]);
  });
  it(`a stake below MIN_ACHIEVEMENT_STAKE (${MIN_ACHIEVEMENT_STAKE}) neither counts nor breaks the run`, () => {
    expect(MIN_ACHIEVEMENT_STAKE).toBe(10);
    expect(settleUpdates({ result: "WIN", staked: 9, share: 0.01 }, 2)).toEqual([]);
    expect(settleUpdates({ result: "LOSS", staked: 9, share: 0.01 }, 2)).toEqual([]);
    expect(settleUpdates({ result: "WIN", staked: 10, share: 0.5 }, 0)).toEqual([{ key: "bullseye", add: 1 }, { key: "sniper", set: 1, current: 1 }]);
  });
});

describe("check-in", () => {
  it("extends the run after yesterday, restarts otherwise; counts mornings before 08:00 UTC", () => {
    expect(checkinUpdates({ yesterdayAt: new Date("2026-12-12T10:00:00Z"), regularCurrent: 6, at: new Date("2026-12-13T07:59:59.999Z") })).toEqual([
      { key: "regular", set: 7, current: 7 }, { key: "early-bird", add: 1 },
    ]);
    expect(checkinUpdates({ yesterdayAt: null, regularCurrent: 6, at: new Date("2026-12-13T08:00:00Z") })).toEqual([{ key: "regular", set: 1, current: 1 }]);
  });
  it("one bonus per UTC date: yesterday's late bonus doesn't hide today's early one", () => {
    expect(checkinUpdates({ yesterdayAt: new Date("2026-12-12T23:30:00Z"), regularCurrent: 1, at: new Date("2026-12-13T00:00:00Z") })).toEqual([
      { key: "regular", set: 2, current: 2 }, { key: "early-bird", add: 1 },
    ]);
  });
  it("UTC date and hour", () => {
    expect(utcDate(new Date("2026-12-13T23:59:59.999Z"))).toBe("2026-12-13");
    expect(utcDate(new Date("2026-12-14T00:00:00Z"))).toBe("2026-12-14");
    expect(utcHour(new Date("2026-12-13T21:30:00Z"))).toBe(21);
    expect(utcMonth(new Date("2026-11-30T23:59:59.999Z"))).toBe("2026-11");
  });
});

describe("season, festival, champion, insider", () => {
  it("season starts on Jan 1 00:00 UTC", () => {
    expect(seasonStart(new Date("2026-12-31T23:59:59.999Z")).toISOString()).toBe("2026-01-01T00:00:00.000Z");
    expect(seasonStart(new Date("2027-01-01T00:00:00Z")).toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
  it("a festival counts with two or more markets, all staked", () => {
    expect(wholeFestivalDone(1, 1)).toBe(false);
    expect(wholeFestivalDone(2, 3)).toBe(false);
    expect(wholeFestivalDone(3, 3)).toBe(true);
  });
  it("champion levels", () => {
    expect([1, 2, 10, 11, 100, 101].map(championLevel)).toEqual([3, 2, 2, 1, 1, 0]);
  });
  it("insider steps", () => {
    expect(insiderSteps({ avatarUrl: "x", nickname: null, telegramId: "1" })).toBe(2);
  });
});

describe("anniversary", () => {
  it("is reached on the UTC calendar date a year after the UTC date of sign-up (not the exact instant)", () => {
    const signup = new Date("2025-12-13T10:00:00Z");
    expect(anniversaryReached(signup, new Date("2026-12-12T23:59:59Z"))).toBe(false);
    expect(anniversaryReached(signup, new Date("2026-12-13T00:00:00Z"))).toBe(true);
    // signed up at 23:30 UTC Dec 13: the anniversary is Dec 13, not Dec 14
    expect(anniversaryReached(new Date("2025-12-13T23:30:00Z"), new Date("2026-12-12T23:59:59Z"))).toBe(false);
    expect(anniversaryReached(new Date("2025-12-13T23:30:00Z"), new Date("2026-12-13T00:10:00Z"))).toBe(true);
    // 29 February → 1 March next year
    expect(anniversaryReached(new Date("2028-02-29T09:00:00Z"), new Date("2029-02-28T23:59:59Z"))).toBe(false);
    expect(anniversaryReached(new Date("2028-02-29T09:00:00Z"), new Date("2029-03-01T00:00:00Z"))).toBe(true);
  });
  it("windows cover the day, 7 missed days before it and one more (29 February), for every past year since the first user", () => {
    const now = new Date("2028-12-14T00:10:00Z"); // the daily run, Dec 14
    const w = anniversaryWindows(now, new Date("2026-03-01T00:00:00Z"));
    expect(w.map((x) => [x.from.toISOString(), x.to.toISOString()])).toEqual([
      ["2027-12-06T00:00:00.000Z", "2027-12-15T00:00:00.000Z"],
      ["2026-12-06T00:00:00.000Z", "2026-12-15T00:00:00.000Z"],
    ]);
    // the job was down Mar 1–7 2029: on Mar 8 a 29 February 2028 sign-up is still in the window
    const leap = anniversaryWindows(new Date("2029-03-08T00:10:00Z"), new Date("2028-01-01T00:00:00Z"));
    expect(leap).toHaveLength(1);
    const feb29 = new Date("2028-02-29T09:00:00Z");
    expect(feb29 >= leap[0].from && feb29 < leap[0].to).toBe(true);
    expect(anniversaryReached(feb29, new Date("2029-03-08T00:10:00Z"))).toBe(true);
    expect(anniversaryWindows(now, new Date("2028-01-01T00:00:00Z"))).toEqual([]);
  });
});

describe("monthsToRun", () => {
  it("every finished UTC month after the last processed one", () => {
    const now = new Date("2027-02-01T00:00:00Z"); // Feb 1, 00:00 UTC: January is finished
    expect(monthsToRun(null, "2026-11", now)).toEqual(["2026-11", "2026-12", "2027-01"]);
    expect(monthsToRun("2026-12", "2026-11", now)).toEqual(["2027-01"]);
    expect(monthsToRun("2027-01", "2026-11", now)).toEqual([]);
    expect(monthsToRun("2026-12", "2026-11", new Date("2027-01-31T23:59:59.999Z"))).toEqual([]);
  });
  it("month bounds are 00:00 UTC on the 1st", () => {
    expect(monthStartUtc("2026-12").toISOString()).toBe("2026-12-01T00:00:00.000Z");
  });
});

describe("shownProgress", () => {
  it("«Весь сезон» shows only the current season's count; other keys show progress", () => {
    const now = new Date("2027-01-05T10:00:00Z");
    expect(shownProgress("whole-season", { progress: 3, current: 2026 }, now)).toBe(0);
    expect(shownProgress("whole-season", { progress: 2, current: 2027 }, now)).toBe(2);
    expect(shownProgress("bullseye", { progress: 7, current: 0 }, now)).toBe(7);
  });
});
