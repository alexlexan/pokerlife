// api/src/routes/agent/shop.test.ts
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../../lib/prisma", () => ({ get prisma() { return h.db; } }));

import shopRouter from "./shop";
import { errorHandler } from "../../middleware/errorHandler";
import { fakePrisma } from "../../../test/fakePrisma";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/agent", shopRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe("agent shop orders", () => {
  it("lists NEW orders with the user's email and telegram", async () => {
    h.db = fakePrisma({ "shopOrder.findMany": [{
      id: "o1", itemId: "ticket-5", price: 1500, month: "2026-12", status: "NEW", details: "nick river_rat", note: null,
      createdAt: new Date("2026-12-12T10:00:00Z"), user: { id: "u1", email: "a@b.c", nickname: "river_rat", telegramUsername: "rr" },
    }] });
    const body = await (await fetch(`${base}/agent/shop/orders?status=NEW`)).json();
    expect(body.orders[0]).toMatchObject({ id: "o1", itemId: "ticket-5", user: { email: "a@b.c", telegramUsername: "rr" } });
  });

  it("marks an order done with a note", async () => {
    let data: unknown;
    h.db = fakePrisma({
      "shopOrder.findUnique": { id: "o1", status: "NEW", userId: "u1", price: 1500 },
      "shopOrder.updateMany": (a: { data: unknown }) => { data = a.data; return { count: 1 }; },
    });
    const res = await fetch(`${base}/agent/shop/orders/o1/done`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ note: "GG ticket sent" }) });
    expect(res.status).toBe(200);
    expect(data).toMatchObject({ status: "DONE", note: "GG ticket sent" });
  });

  it("cancels with a refund", async () => {
    const exec: { sql: string; values: unknown[] }[] = [];
    h.db = fakePrisma({
      "shopOrder.findUnique": { id: "o1", status: "NEW", userId: "u1", price: 1500 },
      "shopOrder.updateMany": { count: 1 },
      "$executeRaw": (q: { sql: string; values: unknown[] }) => { exec.push(q); return 1; },
    });
    const res = await fetch(`${base}/agent/shop/orders/o1/cancel`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ note: "tournament cancelled" }) });
    expect(res.status).toBe(200);
    expect(exec.find((q) => q.sql.includes("INSERT INTO \"PointsEntry\""))!.values).toEqual(expect.arrayContaining([1500, "REFUND", "shop-refund:o1"]));
  });

  it("done loses a race: updateMany count 0 gives 409", async () => {
    h.db = fakePrisma({
      "shopOrder.findUnique": { id: "o1", status: "NEW", userId: "u1", price: 1500 },
      "shopOrder.updateMany": { count: 0 },
    });
    const res = await fetch(`${base}/agent/shop/orders/o1/done`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ note: "x" }) });
    expect(res.status).toBe(409);
  });

  it("cancel loses a race: 409 and no refund", async () => {
    const exec: { sql: string }[] = [];
    h.db = fakePrisma({
      "shopOrder.findUnique": { id: "o1", status: "NEW", userId: "u1", price: 1500 },
      "shopOrder.updateMany": { count: 0 },
      "$executeRaw": (q: { sql: string }) => { exec.push(q); return 1; },
    });
    const res = await fetch(`${base}/agent/shop/orders/o1/cancel`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ note: "x" }) });
    expect(res.status).toBe(409);
    expect(exec.some((q) => q.sql.includes("INSERT INTO \"PointsEntry\""))).toBe(false);
  });

  it("defaults the list to NEW", async () => {
    let where: unknown;
    h.db = fakePrisma({ "shopOrder.findMany": (a: { where: unknown }) => { where = a.where; return []; } });
    await fetch(`${base}/agent/shop/orders`);
    expect(where).toEqual({ status: "NEW" });
  });

  it("refuses to touch a finished order", async () => {
    h.db = fakePrisma({ "shopOrder.findUnique": { id: "o1", status: "DONE", userId: "u1", price: 1500 } });
    const res = await fetch(`${base}/agent/shop/orders/o1/cancel`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ note: "x" }) });
    expect(res.status).toBe(409);
  });
});
