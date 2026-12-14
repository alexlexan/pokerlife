import { describe, it, expect } from "vitest";
import { recount } from "./recount";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

function db(spec: FakeSpec) {
  const saved: [string, number][] = [];
  const tx = fakePrisma({
    $queryRaw: (sql: string) => (sql.includes("FOR UPDATE") ? [{ achievementsAt: new Date(), bannedAt: null }] : [{ n: 10 }]),
    "userAchievement.findMany": [],
    "userAchievement.upsert": (a: { where: { userId_key: { key: string } }; update: { progress: number } }) => {
      saved.push([a.where.userId_key.key, a.update.progress]);
      return {};
    },
    $executeRaw: 1,
    ...spec,
  });
  return { tx, saved };
}

describe("recount (inside the action's transaction)", () => {
  it("soul: distinct likers of the author's visible comments", async () => {
    const { tx, saved } = db({});
    await recount(tx, "soul", "u1");
    expect(saved).toEqual([["soul", 10]]);
  });
  it("soul: only likers whose account is 7+ days old and not banned", async () => {
    let sql = "";
    const { tx } = db({ $queryRaw: (q: string) => (q.includes("FOR UPDATE") ? [{ achievementsAt: new Date(), bannedAt: null }] : ((sql = q), [{ n: 3 }])) });
    await recount(tx, "soul", "u1");
    const flat = sql.replace(/\s+/g, " ");
    expect(flat).toMatch(/JOIN "User" u ON u\."id" = r\."userId"/);
    expect(flat).toContain('u."bannedAt" IS NULL');
    expect(flat).toContain(`u."createdAt" <= now() - interval '7 days'`);
  });
  it("fan and insider and bughunter", async () => {
    const { tx, saved } = db({ "subscription.count": 10, "user.findUnique": { avatarUrl: "a", nickname: "pokerfox", telegramId: null }, "feedback.count": 1 });
    await recount(tx, "fan", "u1");
    await recount(tx, "insider", "u1");
    await recount(tx, "bughunter", "u1");
    expect(saved).toEqual([["fan", 10], ["insider", 2], ["bughunter", 1]]);
  });
  it("skips the count once gold", async () => {
    const { tx, saved } = db({ "userAchievement.findMany": [{ key: "fan", progress: 10, current: 0, tier: 1 }], "subscription.count": () => { throw new Error("no count"); } });
    await recount(tx, "fan", "u1");
    expect(saved).toEqual([]);
  });
  it("skips an uninitialised or banned user (the backfill counts them later)", async () => {
    const a = db({ $queryRaw: () => [{ achievementsAt: null, bannedAt: null }], "subscription.count": () => { throw new Error("no count"); } });
    await recount(a.tx, "fan", "u1");
    const b = db({ $queryRaw: () => [{ achievementsAt: new Date(), bannedAt: new Date() }], "subscription.count": () => { throw new Error("no count"); } });
    await recount(b.tx, "fan", "u1");
    expect([...a.saved, ...b.saved]).toEqual([]);
  });
});
