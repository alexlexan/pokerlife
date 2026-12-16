import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { buyItem } from "./buy";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

const now = new Date("2026-12-20T12:00:00Z");
const oldUser = { createdAt: new Date("2026-10-01T00:00:00Z"), points: 5000 };

function db(spec: FakeSpec, insertResult = 1) {
  const exec: { sql: string; values: unknown[] }[] = [];
  const calls: string[] = [];
  const rec = <T,>(name: string, v: T) => () => { calls.push(name); return v; };
  h.db = fakePrisma({
    "$executeRaw": (q: { sql: string; values: unknown[] }) => {
      exec.push(q);
      calls.push(q.sql.includes("pg_advisory_xact_lock") ? "lock" : "sql");
      return q.sql.includes("INSERT INTO \"PointsEntry\"") ? insertResult : 1;
    },
    "pointsEntry.findUnique": rec("findPrev", null),
    "user.findUniqueOrThrow": oldUser,
    "shopOrder.count": rec("count", 0),
    "userCosmetic.findMany": [],
    ...spec,
  });
  return Object.assign(exec, { calls });
}

describe("buyItem — prizes", () => {
  it("creates an order and spends the price", async () => {
    const created: unknown[] = [];
    const exec = db({ "shopOrder.create": (a: { data: unknown }) => { created.push(a.data); return { id: "o1" }; } });
    const r = await buyItem({ userId: "u1", itemId: "ticket-5", requestId: "r1", details: "nick: river_rat", now });
    expect(r).toEqual({ kind: "order", orderId: "o1", points: 5000 });
    expect(created[0]).toMatchObject({ userId: "u1", itemId: "ticket-5", price: 1000, month: "2026-12", requestId: "r1", details: "nick: river_rat" });
    expect(exec.some((q) => q.sql.includes("pg_advisory_xact_lock"))).toBe(true);
    expect(exec.find((q) => q.sql.includes("INSERT INTO \"PointsEntry\""))!.values).toEqual(expect.arrayContaining([-1000, "SPEND", "shop:r1"]));
  });

  it("takes the lock before anything else", async () => {
    const exec = db({ "shopOrder.create": { id: "o1" } });
    await buyItem({ userId: "u1", itemId: "ticket-5", requestId: "r1", now });
    expect(exec.calls.slice(0, 3)).toEqual(["lock", "findPrev", "count"]);
  });

  it("a retry of a bought prize returns the original order and charges nothing", async () => {
    const exec = db({ "pointsEntry.findUnique": { userId: "u1", note: "ticket-5" }, "shopOrder.findUnique": { id: "o1" } });
    const r = await buyItem({ userId: "u1", itemId: "ticket-5", requestId: "r1", now });
    expect(r).toEqual({ kind: "order", orderId: "o1", points: 5000, replay: true });
    expect(exec.some((q) => q.sql.includes("INSERT"))).toBe(false);
  });

  it("refuses a requestId already spent on another item", async () => {
    db({ "pointsEntry.findUnique": { userId: "u1", note: "frame-neon" } });
    await expect(buyItem({ userId: "u1", itemId: "ticket-5", requestId: "r1", now }))
      .rejects.toMatchObject({ status: 409, code: "duplicate_request" });
  });

  it("refuses a requestId spent by another user", async () => {
    db({ "pointsEntry.findUnique": { userId: "u2", note: "ticket-5" } });
    await expect(buyItem({ userId: "u1", itemId: "ticket-5", requestId: "r1", now }))
      .rejects.toMatchObject({ status: 409, code: "duplicate_request" });
  });

  it("rolls back when the ledger says the key was already applied", async () => {
    db({ "shopOrder.create": { id: "o1" } }, 0);
    await expect(buyItem({ userId: "u1", itemId: "ticket-5", requestId: "r1", now }))
      .rejects.toMatchObject({ status: 409, code: "duplicate_request" });
  });

  it("refuses when not eligible, listing the reasons", async () => {
    db({ "user.findUniqueOrThrow": { ...oldUser, createdAt: new Date("2026-12-10T00:00:00Z") } });
    await expect(buyItem({ userId: "u1", itemId: "ticket-5", requestId: "r2", now }))
      .rejects.toMatchObject({ status: 403, code: "not_eligible", details: { blocks: ["account_too_new"] } });
  });

  it("refuses when the month's stock is gone", async () => {
    db({ "shopOrder.count": 1 });
    await expect(buyItem({ userId: "u1", itemId: "ticket-50", requestId: "r3", now }))
      .rejects.toMatchObject({ status: 409, code: "out_of_stock" });
  });

  it("refuses merch that is not produced yet", async () => {
    db({});
    await expect(buyItem({ userId: "u1", itemId: "merch-cap", requestId: "r4", now }))
      .rejects.toMatchObject({ status: 409, code: "not_available" });
  });
});

describe("buyItem — cosmetics", () => {
  it("adds the item to the user's cosmetics", async () => {
    const owned: unknown[] = [];
    const exec = db({ "userCosmetic.create": (a: { data: unknown }) => { owned.push(a.data); return a.data; } });
    const r = await buyItem({ userId: "u1", itemId: "frame-neon", requestId: "r5", now });
    expect(r).toEqual({ kind: "cosmetic", itemId: "frame-neon", points: 5000 });
    expect(owned).toEqual([{ userId: "u1", itemId: "frame-neon" }]);
    expect(exec.find((q) => q.sql.includes("INSERT INTO \"PointsEntry\""))!.values).toEqual(expect.arrayContaining([-400, "SPEND", "shop:r5"]));
  });

  it("a retry of a bought cosmetic returns the original result", async () => {
    const exec = db({ "pointsEntry.findUnique": { userId: "u1", note: "frame-neon" }, "userCosmetic.findMany": [{ itemId: "frame-neon" }] });
    const r = await buyItem({ userId: "u1", itemId: "frame-neon", requestId: "r5", now });
    expect(r).toEqual({ kind: "cosmetic", itemId: "frame-neon", points: 5000, replay: true });
    expect(exec.some((q) => q.sql.includes("INSERT"))).toBe(false);
  });

  it("refuses an item already owned", async () => {
    db({ "userCosmetic.findMany": [{ itemId: "frame-neon" }] });
    await expect(buyItem({ userId: "u1", itemId: "frame-neon", requestId: "r6", now }))
      .rejects.toMatchObject({ status: 409, code: "already_owned" });
  });

  it("refuses an ocean badge out of order", async () => {
    db({});
    await expect(buyItem({ userId: "u1", itemId: "ocean-crab", requestId: "r7", now }))
      .rejects.toMatchObject({ status: 409, code: "ladder_order", details: { needs: "ocean-fish" } });
  });

  it("rejects an unknown item", async () => {
    db({});
    await expect(buyItem({ userId: "u1", itemId: "nope", requestId: "r8", now })).rejects.toMatchObject({ status: 404, code: "unknown_item" });
  });
});
