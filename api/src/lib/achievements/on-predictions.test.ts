import { describe, it, expect } from "vitest";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";
import { onMarketSettled, onStakePlaced } from "./on-predictions";

const now = new Date("2026-12-13T10:00:00Z");
function db(spec: FakeSpec) {
  const saved: { userId: string; key: string; update: Record<string, unknown> }[] = [];
  const tx = fakePrisma({
    $queryRaw: (sql: string) => (sql.includes("FOR UPDATE") ? [{ achievementsAt: new Date(), bannedAt: null }] : [{ n: 5 }]),
    "userAchievement.findMany": [],
    "userAchievement.upsert": (a: { where: { userId_key: { userId: string; key: string } }; update: Record<string, unknown> }) => {
      saved.push({ ...a.where.userId_key, update: a.update });
      return {};
    },
    $executeRaw: 1,
    ...spec,
  });
  return { tx, saved };
}

describe("onStakePlaced", () => {
  it("first stake, whole festival and whole season", async () => {
    const { tx, saved } = db({ "market.count": 2, "stake.findMany": [{ marketId: "m1" }, { marketId: "m2" }] });
    await onStakePlaced(tx, { userId: "u1", festivalId: "F1", now });
    expect(saved.map((s) => s.key)).toEqual(["first-stake", "whole-festival", "whole-season"]);
    expect(saved[2].update).toMatchObject({ progress: 5, current: 2026, tier: 1 }); // current = the season (UTC year)
  });
  it("whole season: a new season restarts the count from this season's festivals", async () => {
    const { tx, saved } = db({
      "market.count": 9, "stake.findMany": [{ marketId: "m1" }],
      $queryRaw: (sql: string) => (sql.includes("FOR UPDATE") ? [{ achievementsAt: new Date(), bannedAt: null }] : [{ n: 1 }]),
      "userAchievement.findMany": [{ key: "whole-season", progress: 4, current: 2025, tier: 0 }],
    });
    await onStakePlaced(tx, { userId: "u1", festivalId: "F1", now });
    expect(saved.find((s) => s.key === "whole-season")!.update).toMatchObject({ progress: 1, current: 2026, tier: 0 });
  });
  it("no festival → only first stake; uninitialised user → nothing", async () => {
    const a = db({});
    await onStakePlaced(a.tx, { userId: "u1", festivalId: null, now });
    expect(a.saved.map((s) => s.key)).toEqual(["first-stake"]);
    const b = db({ $queryRaw: () => [{ achievementsAt: null, bannedAt: null }] });
    await onStakePlaced(b.tx, { userId: "u1", festivalId: "F1", now });
    expect(b.saved).toEqual([]);
  });
});

describe("onMarketSettled", () => {
  const stakes = [
    { userId: "u1", outcomeId: "a", amount: 10 },
    { userId: "u2", outcomeId: "b", amount: 290 },
    { userId: "u3", outcomeId: "a", amount: 5 }, { userId: "u3", outcomeId: "b", amount: 5 }, // hedge
    { userId: null, outcomeId: "a", amount: 1 },
  ];
  it("counts winners, resets losers, skips uninitialised and banned (filtered in the query)", async () => {
    let asked: unknown;
    const { tx, saved } = db({
      "user.findMany": (a: { where: unknown }) => { asked = a.where; return [{ id: "u1" }, { id: "u2" }, { id: "u3" }]; },
      "userAchievement.findMany": [{ userId: "u1", key: "sniper", progress: 2, current: 2, tier: 0 }],
    });
    await onMarketSettled(tx, { stakes, winnerId: "a", refund: false, now });
    expect(asked).toMatchObject({ achievementsAt: { not: null }, bannedAt: null });
    // winner share = (10 + 5 + 1) / 311 ≈ 5.1%: «Против толпы» yes, «Ран гуд» no; 10 points staked: no «Крупная ставка»
    const u1 = saved.filter((s) => s.userId === "u1").map((s) => [s.key, s.update.progress, s.update.current]);
    expect(u1).toEqual([["bullseye", 1, 0], ["sniper", 3, 3], ["against-crowd", 1, 0]]);
    expect(saved.filter((s) => s.userId === "u2")).toEqual([]); // a loss on an empty row changes nothing
    expect(saved.filter((s) => s.userId === "u3").map((s) => s.key)).toEqual([]); // hedge = loss
  });
  it("a refund or a void counts nothing", async () => {
    const { tx, saved } = db({ "user.findMany": () => { throw new Error("must not read"); } });
    await onMarketSettled(tx, { stakes, winnerId: "a", refund: true, now });
    await onMarketSettled(tx, { stakes, winnerId: null, refund: true, now });
    expect(saved).toEqual([]);
  });
});
