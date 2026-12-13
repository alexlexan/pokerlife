// Input validation of the signed-in user's endpoints: subscriptions, the feed cursor, likes by banned users.
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));
vi.mock("../lib/achievements/recount", () => ({ recount: vi.fn() })); // tested in subscriptions.test.ts

import postsRouter from "./posts";
import subscriptionsRouter from "./subscriptions";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";

process.env.API_JWT_SECRET = "user-input-test-secret";
/** A token per Google id: resolveUser caches users by it, so a banned user gets its own id. */
const token = (sub: string) =>
  jwt.sign({ sub, email: `${sub}@b.c`, name: "Ann" }, "user-input-test-secret", {
    issuer: API_TOKEN_ISSUER,
    audience: API_TOKEN_AUDIENCE,
    expiresIn: "1h",
  });

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/posts", postsRouter);
  app.use("/subscriptions", subscriptionsRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

const user = { "user.upsert": { id: "u1", role: "USER", bannedAt: null } };

async function call(spec: FakeSpec, path: string, init: { method?: string; body?: string; sub?: string } = {}) {
  h.db = fakePrisma(spec);
  const res = await fetch(base + path, {
    method: init.method ?? "GET",
    headers: { "content-type": "application/json", authorization: `Bearer ${token(init.sub ?? "g1")}` },
    body: init.body,
  });
  return { status: res.status, body: await res.json() };
}

describe("POST /subscriptions", () => {
  const streams: Record<string, unknown> = { st1: { id: "st1", playerId: null, active: true }, st2: { id: "st2", playerId: "pl1", active: true }, st3: { id: "st3", playerId: null, active: false } };
  const db = {
    ...user,
    "player.findUnique": { id: "pl1" },
    "mediaSource.findUnique": null,
    "stream.findUnique": (a: { where: { id: string } }) => streams[a.where.id] ?? null,
    "subscription.create": { id: "s1" },
  };

  it.each([
    ["no body", undefined],
    ["empty object", "{}"],
    ["both ids", JSON.stringify({ playerId: "pl1", mediaSourceId: "m1" })],
    ["player + stream", JSON.stringify({ playerId: "pl1", streamId: "st1" })],
    ["a non-string id", JSON.stringify({ playerId: 5 })],
    ["an array id", JSON.stringify({ playerId: ["pl1"] })],
    ["an empty id", JSON.stringify({ playerId: "" })],
    ["a null stream id", JSON.stringify({ streamId: null })],
  ])("%s → 400", async (_name, body) => {
    const r = await call(db, "/subscriptions", { method: "POST", body });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("invalid_body");
  });

  it("an unknown id → 404 (not a foreign-key 409)", async () => {
    const r = await call(db, "/subscriptions", { method: "POST", body: JSON.stringify({ mediaSourceId: "nope" }) });
    expect(r.status).toBe(404);
    const s = await call(db, "/subscriptions", { method: "POST", body: JSON.stringify({ streamId: "nope" }) });
    expect(s.status).toBe(404);
  });

  it("a known player → 201", async () => {
    const r = await call({ ...db, $queryRaw: [] }, "/subscriptions", { method: "POST", body: JSON.stringify({ playerId: "pl1" }) });
    expect(r.status).toBe(201);
  });

  it("a channel without a player → 201 with streamId", async () => {
    let data: unknown;
    const r = await call(
      { ...db, "subscription.create": (a: { data: unknown }) => { data = a.data; return { id: "s2" }; } },
      "/subscriptions",
      { method: "POST", body: JSON.stringify({ streamId: "st1" }) },
    );
    expect(r.status).toBe(201);
    expect(data).toEqual({ userId: "u1", streamId: "st1" });
  });

  it("an inactive channel → 404", async () => {
    const r = await call(db, "/subscriptions", { method: "POST", body: JSON.stringify({ streamId: "st3" }) });
    expect(r.status).toBe(404);
  });

  it("a player's channel → 400 use_player (the player is followed instead)", async () => {
    const r = await call(db, "/subscriptions", { method: "POST", body: JSON.stringify({ streamId: "st2" }) });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("use_player");
  });
});

describe("PATCH /subscriptions/:id", () => {
  it("switches the bell of my own subscription", async () => {
    let args: unknown;
    const r = await call(
      { ...user, "subscription.updateMany": (a: unknown) => { args = a; return { count: 1 }; } },
      "/subscriptions/s1",
      { method: "PATCH", body: JSON.stringify({ notify: false }) },
    );
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ id: "s1", notify: false });
    expect(args).toEqual({ where: { id: "s1", userId: "u1" }, data: { notify: false } });
  });

  it("someone else's or an unknown subscription → 404", async () => {
    const r = await call(
      { ...user, "subscription.updateMany": { count: 0 } },
      "/subscriptions/s9",
      { method: "PATCH", body: JSON.stringify({ notify: true }) },
    );
    expect(r.status).toBe(404);
  });

  it.each([
    ["no body", undefined],
    ["a string", JSON.stringify({ notify: "no" })],
    ["another key", JSON.stringify({ mute: true })],
  ])("%s → 400", async (_name, body) => {
    const r = await call({ ...user, "subscription.updateMany": { count: 1 } }, "/subscriptions/s1", { method: "PATCH", body });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("invalid_body");
  });
});

describe("GET /posts cursor", () => {
  it("a repeated cursor → 400", async () => {
    const r = await call({ ...user, "post.findMany": [] }, "/posts?cursor=a&cursor=b");
    expect(r.status).toBe(400);
  });
});

describe("POST /posts/:id/like", () => {
  it("a banned user cannot like → 403", async () => {
    const r = await call(
      { "user.upsert": { id: "u2", role: "USER", bannedAt: new Date() }, "post.findFirst": { id: "p1" } },
      "/posts/p1/like",
      { method: "POST", sub: "banned-g" },
    );
    expect(r.status).toBe(403);
    expect(r.body.error).toBe("banned");
  });
});
