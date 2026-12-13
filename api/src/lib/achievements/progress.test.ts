import { describe, it, expect } from "vitest";
import { fakePrisma } from "../../../test/fakePrisma";
import { applyUpdates, loadRows, lockForAchievements } from "./progress";
import { EMPTY_ROW, type Row } from "./rows";

type Saved = { where: unknown; create: Record<string, unknown>; update: Record<string, unknown> };

function db(rows: Record<string, Row> = {}, flags = { achievementsAt: new Date(), bannedAt: null as Date | null }) {
  const upserts: Saved[] = [];
  const inserts: unknown[][] = [];
  const tx = fakePrisma({
    $queryRaw: () => [flags],
    "userAchievement.findMany": (a: { where: { key: { in: string[] } } }) =>
      a.where.key.in.filter((k) => rows[k]).map((k) => ({ key: k, ...rows[k] })),
    "userAchievement.upsert": (a: Saved) => { upserts.push(a); return {}; },
    $executeRaw: (a: { sql: string; values: unknown[] }) => { if (a.sql.includes("INSERT")) inserts.push(a.values); return 1; },
  });
  return { tx, upserts, inserts };
}
const now = new Date("2026-12-13T10:00:00Z");

describe("lockForAchievements", () => {
  it("true only for an initialised, not banned user (or any not banned with evenUninitialised)", async () => {
    expect(await lockForAchievements(db().tx, "u1")).toBe(true);
    expect(await lockForAchievements(db({}, { achievementsAt: null as unknown as Date, bannedAt: null }).tx, "u1")).toBe(false);
    expect(await lockForAchievements(db({}, { achievementsAt: null as unknown as Date, bannedAt: null }).tx, "u1", { evenUninitialised: true })).toBe(true);
    expect(await lockForAchievements(db({}, { achievementsAt: new Date(), bannedAt: new Date() }).tx, "u1", { evenUninitialised: true })).toBe(false);
  });
});

describe("loadRows", () => {
  it("fills missing keys with an empty row", async () => {
    const rows = await loadRows(db({ soul: { progress: 3, current: 0, tier: 0 } }).tx, "u1", ["soul", "fan"]);
    expect(rows.get("soul")).toEqual({ progress: 3, current: 0, tier: 0 });
    expect(rows.get("fan")).toEqual(EMPTY_ROW);
  });
});

describe("applyUpdates", () => {
  it("credits a new tier once: ACHIEVEMENT, key ach:<user>:<key>:<tier>, no referral share", async () => {
    const { tx, upserts, inserts } = db({ bullseye: { progress: 9, current: 0, tier: 0 } });
    const reached = await applyUpdates(tx, "u1", [{ key: "bullseye", add: 1 }], now);
    expect(reached).toEqual([{ key: "bullseye", tier: 1 }]);
    expect(upserts[0].update).toMatchObject({ progress: 10, tier: 1, tierAt: now });
    expect(inserts).toHaveLength(1);
    expect(inserts[0]).toEqual(expect.arrayContaining(["u1", 40, "ACHIEVEMENT", "ach:u1:bullseye:1", "bullseye:1"]));
    expect(inserts.flat().some((v) => typeof v === "string" && v.startsWith("ref:"))).toBe(false);
  });
  it("writes nothing for an unchanged row", async () => {
    const { tx, upserts } = db({ fan: { progress: 7, current: 0, tier: 0 } });
    await applyUpdates(tx, "u1", [{ key: "fan", set: 5 }, { key: "soul", set: 0 }], now);
    expect(upserts).toEqual([]);
  });
  it("credits every tier passed by a jump", async () => {
    const { tx, inserts } = db();
    await applyUpdates(tx, "u1", [{ key: "bullseye", set: 60 }], now);
    expect(inserts.map((v) => v.find((x) => typeof x === "string" && x.startsWith("ach:")))).toEqual(["ach:u1:bullseye:1", "ach:u1:bullseye:2"]);
  });
  it("uses known rows without reading them again", async () => {
    const { tx, upserts } = db({ sniper: { progress: 9, current: 9, tier: 2 } });
    const known = new Map([["sniper", { progress: 2, current: 2, tier: 0 }]]);
    await applyUpdates(tx, "u1", [{ key: "sniper", set: 3, current: 3 }], now, known);
    expect(upserts[0].update).toMatchObject({ progress: 3, current: 3, tier: 1 });
  });
  it("a tier whose ledger entry already exists is not reached again and keeps its tierAt", async () => {
    const upserts: Saved[] = [];
    const tx = fakePrisma({
      "userAchievement.findMany": [],
      "userAchievement.upsert": (a: Saved) => { upserts.push(a); return {}; },
      $executeRaw: (a: { sql: string; values: unknown[] }) => (a.sql.includes("INSERT") && a.values.includes("ach:u1:bullseye:1") ? 0 : 1),
    });
    const reached = await applyUpdates(tx, "u1", [{ key: "bullseye", set: 60 }], now);
    expect(reached).toEqual([{ key: "bullseye", tier: 2 }]);
    expect(upserts[0].update).toMatchObject({ progress: 60, tier: 2, tierAt: now });
    const none: Saved[] = [];
    const tx2 = fakePrisma({
      "userAchievement.findMany": [],
      "userAchievement.upsert": (a: Saved) => { none.push(a); return {}; },
      $executeRaw: 0,
    });
    expect(await applyUpdates(tx2, "u1", [{ key: "fan", set: 10 }], now)).toEqual([]);
    expect(none[0].update).toMatchObject({ progress: 10, tier: 1 });
    expect(none[0].update).not.toHaveProperty("tierAt");
    expect(none[0].create).not.toHaveProperty("tierAt");
  });
  it("throws on a key that is not in the catalog, or not earnable yet", async () => {
    await expect(applyUpdates(db().tx, "u1", [{ key: "goat", set: 1 }], now)).rejects.toThrow(/unknown achievement/);
    await expect(applyUpdates(db().tx, "u1", [{ key: "mix-player", set: 3 }], now)).rejects.toThrow(/not earnable/);
  });
});
