import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { buyItem } from "./buy";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

const now = new Date("2026-12-20T12:00:00Z");
const oldUser = { createdAt: new Date("2026-10-01T00:00:00Z"), points: 5000 };

function db(spec: FakeSpec) {
  const exec: { sql: string; values: unknown[] }[] = [];
  h.db = fakePrisma({
    "$executeRaw": (q: { sql: string; values: unknown[] }) => { exec.push(q); return 1; },
    "user.findUniqueOrThrow": oldUser,
    "shopOrder.count": 0,
    "userCosmetic.findMany": [],
    ...spec,
  });
  return exec;
}

describe("buyItem — prizes", () => {
  it("creates an order and spends the price", async () => {
    const created: unknown[] = [];
    const exec = db({ "shopOrder.create": (a: { data: unknown }) => { created.push(a.data); return { id: "o1" }; } });
    const r = await buyItem({ userId: "u1", itemId: "ticket-5", requestId: "r1", details: "nick: river_rat", now });
    expect(r).toEqual({ kind: "order", orderId: "o1", points: 5000 });
    expect(created[0]).toMatchObject({ userId: "u1", itemId: "ticket-5", price: 1500, month: "2026-12", requestId: "r1", details: "nick: river_rat" });
    expect(exec.some((q) => q.sql.includes("pg_advisory_xact_lock"))).toBe(true);
    expect(exec.find((q) => q.sql.includes("INSERT INTO \"PointsEntry\""))!.values).toEqual(expect.arrayContaining([-1500, "SPEND", "shop:r1"]));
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
    db({ "userCosmetic.create": (a: { data: unknown }) => { owned.push(a.data); return a.data; } });
    const r = await buyItem({ userId: "u1", itemId: "frame-neon", requestId: "r5", now });
    expect(r).toEqual({ kind: "cosmetic", itemId: "frame-neon", points: 5000 });
    expect(owned).toEqual([{ userId: "u1", itemId: "frame-neon" }]);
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
