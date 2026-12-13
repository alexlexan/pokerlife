// api/src/routes/me-shop.test.ts — /me/shop, /me/shop/buy, /me/shop/equip.
import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));
const buy = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock("../lib/shop/buy", () => ({ buyItem: buy.fn }));
const alert = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock("../lib/shop/alert", () => ({ alertNewOrder: alert.fn }));

import meShopRouter from "./me-shop";
import { requireAuth } from "../middleware/auth";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { resetUserCache } from "../lib/users";
import { Prisma } from "../generated/prisma/client";
import { HttpError } from "../lib/httpError";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";
import { myShopSchema, buyResultSchema } from "../contracts/shop";

process.env.API_JWT_SECRET = "me-shop-test-secret";
const token = jwt.sign({ sub: "g-ms", email: "a@b.c", name: "Ann" }, "me-shop-test-secret", {
  issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE, expiresIn: "1h",
});

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/me", requireAuth, meShopRouter); // in the app it sits behind me.ts's requireAuth
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

async function call(spec: FakeSpec, path: string, method = "GET", auth = true, body?: unknown) {
  resetUserCache(); // resolveUser caches the user for a minute; each call scripts its own
  h.db = fakePrisma({ "user.upsert": { id: "u1", role: "USER", bannedAt: null }, ...spec });
  const res = await fetch(base + path, {
    method,
    headers: { ...(auth ? { authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

describe("GET /me/shop", () => {
  it("returns owned, equipped, prize blocks and orders", async () => {
    const r = await call({
      "user.findUniqueOrThrow": { points: 2400, createdAt: new Date(Date.now() - 5 * 86_400_000), frameId: "frame-neon", nickStyleId: null, badgeId: null },
      "userCosmetic.findMany": [{ itemId: "frame-neon" }],
      "shopOrder.findMany": [],
    }, "/me/shop");
    const body = myShopSchema.parse(r.body);
    expect(body).toMatchObject({ points: 2400, owned: ["frame-neon"], equipped: { frame: "frame-neon", nick: null, badge: null }, prizeBlocks: ["account_too_new"] });
  });
});

beforeEach(() => { buy.fn.mockReset(); alert.fn.mockClear(); });

describe("POST /me/shop/buy", () => {
  const rid = "6f1c8c3e-1b1a-4b7e-9a51-2d8a3f1e9c20";
  it("does not alert on a replayed order and strips the flag", async () => {
    buy.fn.mockResolvedValueOnce({ kind: "order", orderId: "o9", points: 10, replay: true });
    const r = await call({}, "/me/shop/buy", "POST", true, { itemId: "ticket-5", requestId: rid });
    expect(buyResultSchema.parse(r.body)).toEqual({ kind: "order", orderId: "o9", points: 10 });
    expect(r.body).not.toHaveProperty("replay");
    expect(alert.fn).not.toHaveBeenCalled();
  });
  it("refuses a banned user without buying", async () => {
    const r = await call({ "user.upsert": { id: "u1", role: "USER", bannedAt: new Date() } }, "/me/shop/buy", "POST", true, { itemId: "frame-neon", requestId: rid });
    expect(r.status).toBe(403);
    expect(buy.fn).not.toHaveBeenCalled();
  });
  it("maps P2002 to 409 duplicate_request", async () => {
    buy.fn.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("x", { code: "P2002", clientVersion: "7" }));
    const r = await call({}, "/me/shop/buy", "POST", true, { itemId: "frame-neon", requestId: rid });
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ error: "duplicate_request" });
  });
  it("passes HttpError details through", async () => {
    buy.fn.mockRejectedValueOnce(new HttpError(403, "not_eligible", "x", { blocks: ["account_too_new"] }));
    const r = await call({}, "/me/shop/buy", "POST", true, { itemId: "ticket-5", requestId: rid });
    expect(r.status).toBe(403);
    expect(JSON.stringify(r.body)).toContain("account_too_new");
  });

  it("passes the body to buyItem and returns its result", async () => {
    buy.fn.mockResolvedValueOnce({ kind: "cosmetic", itemId: "frame-neon", points: 840 });
    const r = await call({}, "/me/shop/buy", "POST", true, { itemId: "frame-neon", requestId: "6f1c8c3e-1b1a-4b7e-9a51-2d8a3f1e9c11" });
    expect(buyResultSchema.parse(r.body)).toEqual({ kind: "cosmetic", itemId: "frame-neon", points: 840 });
    expect(buy.fn).toHaveBeenCalledWith(expect.objectContaining({ userId: "u1", itemId: "frame-neon" }));
    expect(alert.fn).not.toHaveBeenCalled();
  });
  it("alerts the admins on a prize order", async () => {
    buy.fn.mockResolvedValueOnce({ kind: "order", orderId: "o9", points: 10 });
    const r = await call({}, "/me/shop/buy", "POST", true, { itemId: "ticket-5", requestId: "6f1c8c3e-1b1a-4b7e-9a51-2d8a3f1e9c12" });
    expect(r.status).toBe(200);
    expect(alert.fn).toHaveBeenCalledWith("o9");
  });
  it("rejects a bad body", async () => {
    const r = await call({}, "/me/shop/buy", "POST", true, { itemId: "frame-neon", requestId: "nope" });
    expect(r.status).toBe(400);
  });
});

describe("POST /me/shop/equip", () => {
  it("equips an owned item of the right slot", async () => {
    let data: unknown;
    const r = await call({
      "userCosmetic.findUnique": { itemId: "nick-pink" },
      "user.update": (a: { data: unknown }) => { data = a.data; return {}; },
    }, "/me/shop/equip", "POST", true, { slot: "NICK", itemId: "nick-pink" });
    expect(r.status).toBe(200);
    expect(data).toEqual({ nickStyleId: "nick-pink" });
  });
  it("refuses an item not owned", async () => {
    const r = await call({ "userCosmetic.findUnique": null }, "/me/shop/equip", "POST", true, { slot: "FRAME", itemId: "frame-gold" });
    expect(r.status).toBe(409);
  });
  it("refuses an item of another slot", async () => {
    const r = await call({}, "/me/shop/equip", "POST", true, { slot: "FRAME", itemId: "nick-pink" });
    expect(r.status).toBe(400);
  });
  it("takes an item off with null", async () => {
    let data: unknown;
    await call({ "user.update": (a: { data: unknown }) => { data = a.data; return {}; } }, "/me/shop/equip", "POST", true, { slot: "BADGE", itemId: null });
    expect(data).toEqual({ badgeId: null });
  });
});
