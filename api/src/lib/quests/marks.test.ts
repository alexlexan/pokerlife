import { describe, it, expect } from "vitest";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";
import { applyMarksTx } from "./marks";
import type { RefContext } from "./rules";

const now = new Date("2026-12-13T10:00:00Z"); // UTC date 2026-12-13
const ctx: RefContext = { posts: new Set(["p1", "p2", "p3"]), streams: new Map(), festivals: new Set(["f1"]), games: new Set(), terms: new Set() };
const taken = new Date("2026-12-10T00:00:00Z");
const idle = taken; // pace bucket full (3 slots banked)
const sec = (s: number) => new Date(now.getTime() + s * 1000);
const row = (key: string, x: Record<string, unknown> = {}) =>
  ({ key, progress: 0, current: 0, tier: 0, takenAt: taken, markDay: 0, markCount: 0, paceAt: idle, ...x });

type Ref = { key: string; ref: string };
function db(rows: unknown[], inserted: Ref[], spec: FakeSpec = {}, flags = { achievementsAt: new Date(), bannedAt: null }) {
  const order: string[] = [];
  const days: Record<string, unknown>[] = [];
  const paces: unknown[] = [];
  const upserts: Record<string, unknown>[] = [];
  const deletes: unknown[][] = [];
  const ledger: string[] = [];
  const raw: unknown[][] = [];
  const tx = fakePrisma({
    $queryRaw: (sql: string) => {
      if (sql.includes("FOR UPDATE")) { order.push("lock"); return [flags]; }
      if (sql.includes('INSERT INTO "UserQuestRef"')) { order.push("insert"); return inserted; }
      throw new Error("unexpected query " + sql);
    },
    "userAchievement.findMany": () => { order.push("read"); return rows; },
    "userAchievement.upsert": (a: { update: Record<string, unknown> }) => { upserts.push(a.update); return {}; },
    "userAchievement.update": (a: { data: Record<string, unknown> }) => {
      const { paceAt, ...rest } = a.data;
      days.push(rest);
      paces.push(paceAt);
      return { key: "x" };
    },
    "userQuestRef.findMany": [],
    $executeRaw: (a: { sql: string; values: unknown[] }) => {
      if (a.sql.includes('DELETE FROM "UserQuestRef"')) deletes.push(a.values);
      if (a.sql.includes('INSERT INTO "UserQuestRef"')) raw.push(a.values.flatMap((v) => (v as { values?: unknown[] })?.values ?? [v]));
      const k = a.values.find((v) => typeof v === "string" && v.startsWith("ach:"));
      if (a.sql.includes('INSERT INTO "PointsEntry"') && typeof k === "string") ledger.push(k);
      return 1;
    },
    ...spec,
  });
  return { tx, order, days, paces, upserts, deletes, ledger, raw };
}

describe("applyMarksTx", () => {
  it("counts a fresh ref of a taken quest; rejects the rest with a reason; the user row is locked first", async () => {
    const d = db([row("reader", { progress: 19 })], [{ key: "reader", ref: "p1" }]);
    const out = await applyMarksTx(d.tx, "u1", [
      { key: "reader", ref: "p1" }, { key: "reader", ref: "p1" }, { key: "reader", ref: "p9" },
      { key: "viewer", ref: "s1" }, { key: "goat", ref: "x" },
    ], ctx, now);
    expect(out.map((o) => o.status)).toEqual(["counted", "duplicate", "invalid", "not_taken", "invalid"]);
    expect(out[0]).toMatchObject({ progress: 20, tier: 1, target: 100, points: 10, today: 1, dailyCap: 30 });
    expect(out[3]).toMatchObject({ today: 0, dailyCap: 6 });
    expect(out[4]).toMatchObject({ today: 0, dailyCap: 0 });
    expect(d.ledger).toEqual(["ach:u1:reader:1"]);
    expect(d.days).toEqual([{ markDay: 20261213, markCount: 1 }]);
    expect(d.order).toEqual(["lock", "read", "insert"]);
  });
  it("a ref counted before is a duplicate (the insert returned nothing)", async () => {
    const d = db([row("reader")], []);
    const out = await applyMarksTx(d.tx, "u1", [{ key: "reader", ref: "p2" }], ctx, now);
    expect(out[0].status).toBe("duplicate");
    expect(d.upserts).toEqual([]);
    expect(d.days).toEqual([]);
  });
  it("a ref already stored doesn't take a slot of the daily cap", async () => {
    const d = db([row("reader", { markDay: 20261213, markCount: 29 })], [{ key: "reader", ref: "p2" }], {
      "userQuestRef.findMany": [{ key: "reader", ref: "p1", createdAt: taken }],
    });
    const out = await applyMarksTx(d.tx, "u1", [{ key: "reader", ref: "p1" }, { key: "reader", ref: "p2" }, { key: "reader", ref: "p3" }], ctx, now);
    expect(out.map((o) => o.status)).toEqual(["duplicate", "counted", "capped"]);
    expect(out.map((o) => o.today)).toEqual([30, 30, 30]);
    expect(d.days).toEqual([{ markDay: 20261213, markCount: 30 }]);
  });
  it("every result of a quest carries the state after the batch: counted, duplicate and capped alike", async () => {
    const d = db([row("reader", { progress: 19, markDay: 20261213, markCount: 28 })], [{ key: "reader", ref: "p2" }, { key: "reader", ref: "p3" }], {
      "userQuestRef.findMany": [{ key: "reader", ref: "p1", createdAt: taken }],
    });
    const out = await applyMarksTx(d.tx, "u1", [
      { key: "reader", ref: "p1" }, { key: "reader", ref: "p2" }, { key: "reader", ref: "p3" }, { key: "reader", ref: "p9" },
    ], ctx, now);
    expect(out.map((o) => o.status)).toEqual(["duplicate", "counted", "counted", "invalid"]);
    for (const o of out) expect(o).toMatchObject({ progress: 21, tier: 1, target: 100, today: 30, dailyCap: 30 });
    const capped = db([row("reader", { progress: 19, markDay: 20261213, markCount: 29 })], [{ key: "reader", ref: "p2" }]);
    const o2 = await applyMarksTx(capped.tx, "u1", [{ key: "reader", ref: "p2" }, { key: "reader", ref: "p3" }], ctx, now);
    expect(o2.map((o) => o.status)).toEqual(["counted", "capped"]);
    for (const o of o2) expect(o).toMatchObject({ progress: 20, tier: 1, target: 100, today: 30 });
  });
  it("the daily cap counts today's marks only", async () => {
    const full = db([row("reader", { markDay: 20261213, markCount: 30 })], []);
    expect((await applyMarksTx(full.tx, "u1", [{ key: "reader", ref: "p1" }], ctx, now))[0]).toMatchObject({ status: "capped", today: 30, dailyCap: 30 });
    expect(full.order).toEqual(["lock", "read"]);
    const yesterday = db([row("reader", { markDay: 20261212, markCount: 30 })], [{ key: "reader", ref: "p1" }]);
    expect((await applyMarksTx(yesterday.tx, "u1", [{ key: "reader", ref: "p1" }], ctx, now))[0]).toMatchObject({ status: "counted", today: 1 });
    expect(yesterday.days).toEqual([{ markDay: 20261213, markCount: 1 }]);
  });
  it("the last tier finishes the quest: not taken any more, its refs deleted", async () => {
    const d = db([row("reader", { progress: 499, tier: 2 })], [{ key: "reader", ref: "p1" }]);
    const out = await applyMarksTx(d.tx, "u1", [{ key: "reader", ref: "p1" }], ctx, now);
    expect(out[0]).toMatchObject({ status: "counted", progress: 500, tier: 3, target: 500, points: 40 });
    expect(d.days).toEqual([{ markDay: 20261213, markCount: 1, takenAt: null }]);
    expect(d.deletes).toEqual([["u1", "reader"]]);
  });
  it("a dropped or finished quest counts nothing", async () => {
    const d = db([row("reader", { takenAt: null }), row("viewer", { tier: 2, progress: 25 })], []);
    const out = await applyMarksTx(d.tx, "u1", [{ key: "reader", ref: "p1" }, { key: "viewer", ref: "s1" }], ctx, now);
    expect(out.map((o) => o.status)).toEqual(["not_taken", "finished"]);
  });
  it("a finished quest (takenAt cleared at the last tier) answers finished, not not_taken", async () => {
    const d = db([row("reader", { takenAt: null, tier: 3, progress: 500 })], []);
    const out = await applyMarksTx(d.tx, "u1", [{ key: "reader", ref: "p1" }], ctx, now);
    expect(out[0]).toMatchObject({ status: "finished", progress: 500, tier: 3, target: 500 });
  });
  it("«Болельщик»: the third UTC date in a row of one festival", async () => {
    const prev = (refs: string[]) => (a: { where: { ref?: unknown } }) =>
      a.where.ref ? refs.map((ref) => ({ key: "fan-live", ref })) : [];
    const d = db([row("fan-live")], [{ key: "fan-live", ref: "f1:2026-12-13" }], {
      "userQuestRef.findMany": prev(["f1:2026-12-12", "f1:2026-12-11"]),
    });
    const out = await applyMarksTx(d.tx, "u1", [{ key: "fan-live", ref: "f1" }], ctx, now);
    expect(out[0]).toMatchObject({ status: "counted", progress: 1, tier: 1, points: 20 });
    const two = db([row("fan-live")], [{ key: "fan-live", ref: "f1:2026-12-13" }], { "userQuestRef.findMany": prev(["f1:2026-12-12"]) });
    const o2 = await applyMarksTx(two.tx, "u1", [{ key: "fan-live", ref: "f1" }], ctx, now);
    expect(o2[0]).toMatchObject({ status: "counted", progress: 0, tier: 0 });
    expect(two.upserts[0]).toMatchObject({ current: 2 });
  });
  it("banned or not counted yet → nothing", async () => {
    const d = db([], [], {}, { achievementsAt: new Date(), bannedAt: new Date() as unknown as null });
    expect((await applyMarksTx(d.tx, "u1", [{ key: "reader", ref: "p1" }], ctx, now))[0].status).toBe("not_taken");
    expect(d.order).toEqual(["lock"]);
  });
});

describe("applyMarksTx — pace (server-side minimum time per mark)", () => {
  it("attack: a script sends 20 fresh posts at once → the bank (3) counts, the rest are too_fast with a retry hint", async () => {
    const refs = Array.from({ length: 20 }, (_, i) => `q${i}`);
    const many: RefContext = { ...ctx, posts: new Set(refs) };
    const d = db([row("reader")], refs.slice(0, 3).map((ref) => ({ key: "reader", ref })));
    const out = await applyMarksTx(d.tx, "u1", refs.map((ref) => ({ key: "reader", ref })), many, now);
    expect(out.filter((o) => o.status === "counted")).toHaveLength(3);
    expect(out.slice(3).every((o) => o.status === "too_fast")).toBe(true);
    expect(out[3]).toMatchObject({ retryIn: 15, today: 3 });
    expect(out[0].retryIn).toBe(0);
    expect(d.days).toEqual([{ markDay: 20261213, markCount: 3 }]);
    expect(d.paces).toEqual([now]); // empty: the next slot comes at now + 15 s
  });
  it("a bucket spent until now + 10 s: too_fast, nothing written; at that moment it counts", async () => {
    const d = db([row("reader", { paceAt: sec(-5) })], []);
    const out = await applyMarksTx(d.tx, "u1", [{ key: "reader", ref: "p1" }], ctx, now);
    expect(out[0]).toMatchObject({ status: "too_fast", retryIn: 10 });
    expect(d.order).toEqual(["lock", "read"]);
    expect(d.days).toEqual([]);
    const ok = db([row("reader", { paceAt: sec(-15) })], [{ key: "reader", ref: "p1" }]);
    expect((await applyMarksTx(ok.tx, "u1", [{ key: "reader", ref: "p1" }], ctx, now))[0].status).toBe("counted");
    expect(ok.paces).toEqual([now]);
  });
  it("duplicates, invalid refs and capped marks spend no pace slot", async () => {
    const d = db([row("reader", { paceAt: sec(-15) })], [{ key: "reader", ref: "p3" }], {
      "userQuestRef.findMany": [{ key: "reader", ref: "p1", createdAt: taken }],
    });
    const out = await applyMarksTx(d.tx, "u1", [
      { key: "reader", ref: "p1" }, { key: "reader", ref: "p9" }, { key: "reader", ref: "p3" }, { key: "reader", ref: "p2" },
    ], ctx, now);
    expect(out.map((o) => o.status)).toEqual(["duplicate", "invalid", "counted", "too_fast"]);
    const full = db([row("reader", { paceAt: sec(-15), markDay: 20261213, markCount: 30 })], []);
    expect((await applyMarksTx(full.tx, "u1", [{ key: "reader", ref: "p1" }], ctx, now))[0].status).toBe("capped"); // final, not too_fast
  });
  it("a race duplicate (the insert returned nothing) gives its pace slot back", async () => {
    const d = db([row("reader", { paceAt: sec(-30) })], [{ key: "reader", ref: "p2" }]);
    const out = await applyMarksTx(d.tx, "u1", [{ key: "reader", ref: "p1" }, { key: "reader", ref: "p2" }], ctx, now);
    expect(out.map((o) => o.status)).toEqual(["duplicate", "counted"]);
    expect(d.paces).toEqual([sec(-15)]); // one slot spent, one left
  });
  it("each quest has its own bucket: glossary every 5 s, viewer every 2 min", async () => {
    const c: RefContext = { ...ctx, streams: new Map([["s1", 1], ["s2", 2]]), terms: new Set(["nuts", "kicker"]) };
    const d = db([row("glossary", { paceAt: sec(-5) }), row("viewer", { paceAt: sec(-120) })],
      [{ key: "glossary", ref: "nuts" }, { key: "viewer", ref: "s1@1" }]);
    const out = await applyMarksTx(d.tx, "u1", [
      { key: "glossary", ref: "nuts" }, { key: "glossary", ref: "kicker" }, { key: "viewer", ref: "s1" }, { key: "viewer", ref: "s2" },
    ], c, now);
    expect(out.map((o) => [o.status, o.retryIn])).toEqual([["counted", 0], ["too_fast", 5], ["counted", 0], ["too_fast", 120]]);
  });
  it("attack: night needs its server hour on top of the pace (05:59:59 counts, 06:00 doesn't)", async () => {
    const at0559 = new Date("2026-12-13T05:59:59Z");
    const at0600 = new Date("2026-12-13T06:00:00Z");
    const c: RefContext = { ...ctx, streams: new Map([["s1", 1]]) };
    const late = db([row("night-session")], []);
    expect((await applyMarksTx(late.tx, "u1", [{ key: "night-session", ref: "s:s1" }], c, at0600))[0].status).toBe("not_night");
    const ok = db([row("night-session")], [{ key: "night-session", ref: "2026-12-13" }], {
      "userQuestRef.findMany": [{ key: "night-session", ref: "pending:s:s1", createdAt: new Date(at0559.getTime() - 300_000) }],
    });
    expect((await applyMarksTx(ok.tx, "u1", [{ key: "night-session", ref: "s:s1" }], c, at0559))[0].status).toBe("counted");
  });
  describe("night: 5 minutes proven on the server (a pending start, then a mark dwellSec later)", () => {
    const at = new Date("2026-12-13T02:30:00Z"); // 02:30 UTC
    const c: RefContext = { ...ctx, streams: new Map([["s1", 1]]) };
    const pending = (ms: number, ref = "pending:s:s1") => ({ "userQuestRef.findMany": [{ key: "night-session", ref, createdAt: new Date(ms) }] });
    const starts = (d: ReturnType<typeof db>) => d.raw;
    const START = { key: "night-session", ref: "s:s1", start: true };
    it("the start mark only starts: a pending row, `started`, no count, no cap or pace slot", async () => {
      const d = db([row("night-session")], []);
      const out = await applyMarksTx(d.tx, "u1", [START], c, at);
      expect(out[0]).toMatchObject({ status: "started", progress: 0, today: 0, points: 0, retryIn: 0 });
      expect(starts(d)).toEqual([["u1", "night-session", "pending:s:s1", at]]);
      expect(d.days).toEqual([]);
    });
    it("a final mark without its start (the start got lost) starts now and is too_fast for the full dwell — not burned", async () => {
      const d = db([row("night-session")], []);
      const out = await applyMarksTx(d.tx, "u1", [{ key: "night-session", ref: "s:s1" }], c, at);
      expect(out[0]).toMatchObject({ status: "too_fast", retryIn: 300, progress: 0, points: 0 });
      expect(starts(d)).toEqual([["u1", "night-session", "pending:s:s1", at]]);
      expect(d.days).toEqual([]);
      const old = db([row("night-session")], [], pending(at.getTime() - 86_400_000)); // a start from another night
      expect((await applyMarksTx(old.tx, "u1", [{ key: "night-session", ref: "s:s1" }], c, at))[0]).toMatchObject({ status: "too_fast", retryIn: 300 });
      expect(starts(old)).toEqual([["u1", "night-session", "pending:s:s1", at]]);
    });
    it("a mark sooner than 5 minutes after the start is too_fast with the time left; 5 minutes later it counts", async () => {
      const early = db([row("night-session")], [], pending(at.getTime() - 200_000));
      const out = await applyMarksTx(early.tx, "u1", [{ key: "night-session", ref: "s:s1" }], c, at);
      expect(out[0]).toMatchObject({ status: "too_fast", retryIn: 100 });
      expect(starts(early)).toEqual([]);
      const ok = db([row("night-session")], [{ key: "night-session", ref: "2026-12-13" }], pending(at.getTime() - 300_000));
      const done = await applyMarksTx(ok.tx, "u1", [{ key: "night-session", ref: "s:s1" }], c, at);
      expect(done[0]).toMatchObject({ status: "counted", progress: 1, points: 10 });
      expect(ok.deletes).toEqual([["u1", "night-session"]]); // finished: its refs, the pending one too, go
    });
    it("attack: start and finish in one batch — the second is too_fast for the full dwell", async () => {
      const d = db([row("night-session")], []);
      const out = await applyMarksTx(d.tx, "u1", [START, { key: "night-session", ref: "s:s1" }], c, at);
      expect(out.map((o) => [o.status, o.retryIn])).toEqual([["started", 0], ["too_fast", 300]]);
    });
    it("attack: a start from another night, or another ref's start, doesn't count — it starts again", async () => {
      const old = db([row("night-session")], [], pending(at.getTime() - 86_400_000));
      expect((await applyMarksTx(old.tx, "u1", [START], c, at))[0].status).toBe("started");
      expect(starts(old)).toEqual([["u1", "night-session", "pending:s:s1", at]]);
      const other = db([row("night-session")], [], pending(at.getTime() - 600_000, "pending:f:f1"));
      expect((await applyMarksTx(other.tx, "u1", [START], c, at))[0].status).toBe("started");
    });
  });
  it("attack: a user id or extra fields in the items are ignored — the rows read are the caller's", async () => {
    const d = db([row("reader")], [{ key: "reader", ref: "p1" }], {
      "userAchievement.findMany": (a: { where: { userId: string } }) => { expect(a.where.userId).toBe("u1"); return [row("reader")]; },
    });
    const forged = { key: "reader", ref: "p1", userId: "u2" } as { key: string; ref: string };
    const out = await applyMarksTx(d.tx, "u1", [forged], ctx, now);
    expect(out[0]).toEqual(expect.objectContaining({ status: "counted" }));
    expect(out[0]).not.toHaveProperty("userId");
  });
});

