// api/src/routes/subscriptions.test.ts — POST /subscriptions and its «Фанат» recount.
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));
const rc = vi.hoisted(() => ({ recount: vi.fn() }));
vi.mock("../lib/achievements/recount", () => rc);

import subscriptionsRouter from "./subscriptions";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { resetUserCache } from "../lib/users";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";

process.env.API_JWT_SECRET = "subscriptions-test-secret";
const token = jwt.sign({ sub: "g-sub", email: "a@b.c", name: "Ann" }, "subscriptions-test-secret", {
  issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE, expiresIn: "1h",
});

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/subscriptions", subscriptionsRouter);
  app.use(errorHandler);
  // loopback only, like the fetch below: on macOS a wildcard listen(0) can share its port with another process's
  // 127.0.0.1 listener (local tools hold dozens), and the fetch then reaches that process («not found», a flaky run)
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

async function call(spec: FakeSpec, body: unknown) {
  resetUserCache();
  h.db = fakePrisma({ "user.upsert": { id: "u1", role: "USER", bannedAt: null }, ...spec });
  const res = await fetch(base + "/subscriptions", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

describe("POST /subscriptions", () => {
  it("following a player locks the follower, then recounts «Фанат» in the same transaction", async () => {
    rc.recount.mockClear();
    const order: string[] = [];
    const r = await call({
      "player.findUnique": { id: "p1" },
      $queryRaw: (sql: string, values: unknown[]) => { order.push(`lock ${String(values[0])}`); return []; },
      "subscription.create": () => { order.push("create"); return { id: "sub1", userId: "u1", playerId: "p1" }; },
    }, { playerId: "p1" });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ id: "sub1", playerId: "p1" });
    expect(order).toEqual(["lock u1", "create"]);
    expect(rc.recount).toHaveBeenCalledWith(expect.anything(), "fan", "u1");
  });
  it("following a media source doesn't recount", async () => {
    rc.recount.mockClear();
    const r = await call({
      "mediaSource.findUnique": { id: "s1" },
      "subscription.create": { id: "sub1", userId: "u1", mediaSourceId: "s1" },
    }, { mediaSourceId: "s1" });
    expect(r.status).toBe(201);
    expect(rc.recount).not.toHaveBeenCalled();
  });
  it("an unknown player → 404, no recount", async () => {
    rc.recount.mockClear();
    expect((await call({ "player.findUnique": null }, { playerId: "nope" })).status).toBe(404);
    expect(rc.recount).not.toHaveBeenCalled();
  });
});
