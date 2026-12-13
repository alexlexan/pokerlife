import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";
import { setQuestTaken } from "./take";

const now = new Date("2026-12-13T10:00:00Z");
const row = (x: Record<string, unknown> = {}) =>
  ({ key: "reader", progress: 12, current: 0, tier: 0, tierAt: null, takenAt: null, markDay: 0, markCount: 0, paceAt: null, ...x });

function db(spec: FakeSpec, flags = { achievementsAt: new Date(), bannedAt: null as Date | null }) {
  const saved: { create: Record<string, unknown>; update: Record<string, unknown> }[] = [];
  const order: string[] = [];
  h.db = fakePrisma({
    $queryRaw: (sql: string) => { order.push(sql.includes("FOR UPDATE") ? "lock" : sql); return [flags]; },
    "userAchievement.upsert": (a: (typeof saved)[number]) => { order.push("write"); saved.push(a); return row({ ...a.update }); },
    ...spec,
  });
  return Object.assign(saved, { order });
}

describe("setQuestTaken", () => {
  it("only quests: a 5a achievement or «скоро» is unknown", async () => {
    db({});
    expect(await setQuestTaken("u1", "bullseye", true, now)).toEqual({ error: "unknown_quest" });
    expect(await setQuestTaken("u1", "mix-player", true, now)).toEqual({ error: "unknown_quest" });
    expect(await setQuestTaken("u1", "goat", true, now)).toEqual({ error: "unknown_quest" });
  });
  it("take: takenAt = now; progress kept; the user row is locked before the write", async () => {
    const saved = db({ "userAchievement.findUnique": row() });
    const r = await setQuestTaken("u1", "reader", true, now);
    const pace = now; // an empty bucket: the first «Читатель» slot comes 15 s (one dwell) after the take
    expect(saved[0].update).toEqual({ takenAt: now, paceAt: pace });
    expect(saved[0].create).toEqual({ userId: "u1", key: "reader", takenAt: now, paceAt: pace });
    expect(r).toMatchObject({ row: { key: "reader", progress: 12, takenAt: now } });
    expect(saved.order).toEqual(["lock", "write"]);
  });
  it("taking again keeps the first takenAt", async () => {
    const first = new Date("2026-12-01T00:00:00Z");
    const saved = db({ "userAchievement.findUnique": row({ takenAt: first, paceAt: first }) });
    await setQuestTaken("u1", "reader", true, now);
    expect(saved[0].update).toEqual({ takenAt: first });
  });
  it("attack: flooding drop/take never refills the pace bucket (paceAt is kept once set)", async () => {
    const spent = new Date(now.getTime() + 30_000); // bucket ran dry: paceAt ahead of now
    const dropped = db({ "userAchievement.findUnique": row({ takenAt: now, paceAt: spent }) });
    await setQuestTaken("u1", "reader", false, now);
    expect(dropped[0].update).toEqual({ takenAt: null });
    const again = db({ "userAchievement.findUnique": row({ takenAt: null, paceAt: spent }) });
    await setQuestTaken("u1", "reader", true, now);
    expect(again[0].update).toEqual({ takenAt: now });
  });
  it("a finished quest can't be taken", async () => {
    db({ "userAchievement.findUnique": row({ tier: 3, progress: 500 }) });
    expect(await setQuestTaken("u1", "reader", true, now)).toEqual({ error: "finished" });
  });
  it("drop: takenAt = null; never taken → nothing written", async () => {
    const saved = db({ "userAchievement.findUnique": row({ takenAt: now }) });
    await setQuestTaken("u1", "reader", false, now);
    expect(saved[0].update).toEqual({ takenAt: null });
    const none = db({ "userAchievement.findUnique": null });
    expect(await setQuestTaken("u1", "viewer", false, now)).toMatchObject({ row: { key: "viewer", progress: 0, takenAt: null, markCount: 0 } });
    expect([...none]).toEqual([]);
  });
  it("banned (or not counted yet) → banned", async () => {
    db({ "userAchievement.findUnique": row() }, { achievementsAt: new Date(), bannedAt: new Date() });
    expect(await setQuestTaken("u1", "reader", true, now)).toEqual({ error: "banned" });
  });
});
