import { describe, it, expect } from "vitest";
import {
  anniversaryReached, anniversaryWindows, championLevel, checkinUpdates, insiderSteps, marketResult, monthsToRun,
  mskDate, mskHour, seasonStart, settleUpdates, shownProgress, wholeFestivalDone, winnerShare,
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
});

describe("check-in", () => {
  it("extends the run after yesterday, restarts otherwise; counts mornings before 08:00 MSK", () => {
    expect(checkinUpdates({ yesterdayAt: new Date("2026-12-12T10:00:00Z"), regularCurrent: 6, at: new Date("2026-12-13T04:59:00Z") })).toEqual([
      { key: "regular", set: 7, current: 7 }, { key: "early-bird", add: 1 },
    ]);
    expect(checkinUpdates({ yesterdayAt: null, regularCurrent: 6, at: new Date("2026-12-13T05:00:00Z") })).toEqual([{ key: "regular", set: 1, current: 1 }]);
  });
  it("two bonus days in one Moscow morning count as one early morning", () => {
    // 23:30 UTC Dec 12 = 02:30 MSK Dec 13 (bonus day Dec 12), then 01:00 UTC Dec 13 = 04:00 MSK Dec 13 (bonus day Dec 13)
    expect(checkinUpdates({ yesterdayAt: new Date("2026-12-12T23:30:00Z"), regularCurrent: 1, at: new Date("2026-12-13T01:00:00Z") })).toEqual([
      { key: "regular", set: 2, current: 2 },
    ]);
    // yesterday's bonus at 23:30 MSK Dec 12 is another Moscow date: today's 04:00 MSK counts
    expect(checkinUpdates({ yesterdayAt: new Date("2026-12-12T20:30:00Z"), regularCurrent: 1, at: new Date("2026-12-13T01:00:00Z") })).toEqual([
      { key: "regular", set: 2, current: 2 }, { key: "early-bird", add: 1 },
    ]);
    expect(mskDate(new Date("2026-12-12T21:00:00Z"))).toBe("2026-12-13");
  });
  it("mskHour is UTC+3", () => {
    expect(mskHour(new Date("2026-12-13T21:30:00Z"))).toBe(0);
  });
});

describe("season, festival, champion, insider", () => {
  it("season starts on Jan 1 00:00 Moscow", () => {
    expect(seasonStart(new Date("2026-12-31T22:00:00Z")).toISOString()).toBe("2026-12-31T21:00:00.000Z");
    expect(seasonStart(new Date("2026-06-01T00:00:00Z")).toISOString()).toBe("2025-12-31T21:00:00.000Z");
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
  it("is reached on the Moscow calendar date a year after the Moscow date of sign-up (not the exact instant)", () => {
    const signup = new Date("2025-12-13T10:00:00Z"); // 13:00 MSK Dec 13
    expect(anniversaryReached(signup, new Date("2026-12-12T20:59:00Z"))).toBe(false); // 23:59 MSK Dec 12
    expect(anniversaryReached(signup, new Date("2026-12-12T21:00:00Z"))).toBe(true); // 00:00 MSK Dec 13
    // signed up at 01:00 MSK Dec 14 (still Dec 13 in UTC): the anniversary is Dec 14 MSK
    expect(anniversaryReached(new Date("2025-12-13T22:00:00Z"), new Date("2026-12-13T20:59:00Z"))).toBe(false);
    expect(anniversaryReached(new Date("2025-12-13T22:00:00Z"), new Date("2026-12-13T21:10:00Z"))).toBe(true);
    // 29 February → 1 March next year
    expect(anniversaryReached(new Date("2028-02-29T09:00:00Z"), new Date("2029-02-28T12:00:00Z"))).toBe(false);
    expect(anniversaryReached(new Date("2028-02-29T09:00:00Z"), new Date("2029-02-28T21:00:00Z"))).toBe(true);
  });
  it("windows cover the day, 7 missed days before it and one more (29 February), for every past year since the first user", () => {
    const now = new Date("2028-12-13T21:10:00Z"); // 00:10 MSK on Dec 14
    const w = anniversaryWindows(now, new Date("2026-03-01T00:00:00Z"));
    expect(w.map((x) => [x.from.toISOString(), x.to.toISOString()])).toEqual([
      ["2027-12-05T21:00:00.000Z", "2027-12-14T21:00:00.000Z"],
      ["2026-12-05T21:00:00.000Z", "2026-12-14T21:00:00.000Z"],
    ]);
    // the job was down Mar 1–7 2029: on Mar 8 a 29 February 2028 sign-up is still in the window
    const leap = anniversaryWindows(new Date("2029-03-07T21:10:00Z"), new Date("2028-01-01T00:00:00Z"));
    expect(leap).toHaveLength(1);
    const feb29 = new Date("2028-02-29T09:00:00Z");
    expect(feb29 >= leap[0].from && feb29 < leap[0].to).toBe(true);
    expect(anniversaryReached(feb29, new Date("2029-03-07T21:10:00Z"))).toBe(true);
    expect(anniversaryWindows(now, new Date("2028-01-01T00:00:00Z"))).toEqual([]);
  });
});

describe("monthsToRun", () => {
  it("every finished MSK month after the last processed one", () => {
    const now = new Date("2027-02-01T00:30:00Z"); // Feb 1, 03:30 MSK
    expect(monthsToRun(null, "2026-11", now)).toEqual(["2026-11", "2026-12", "2027-01"]);
    expect(monthsToRun("2026-12", "2026-11", now)).toEqual(["2027-01"]);
    expect(monthsToRun("2027-01", "2026-11", now)).toEqual([]);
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
