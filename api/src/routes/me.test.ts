// api/src/routes/me.test.ts
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));

import meRouter from "./me";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { forgetUser } from "../lib/users";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";
import { checkinSchema, myPointsSchema, myStakesSchema } from "../contracts/markets";

process.env.API_JWT_SECRET = "me-test-secret";
const token = jwt.sign({ sub: "g-me", email: "a@b.c", name: "Ann" }, "me-test-secret", {
  issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE, expiresIn: "1h",
});

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/me", meRouter);
  app.use(errorHandler);
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

async function call(spec: FakeSpec, path: string, method = "GET", auth = true) {
  forgetUser("g-me"); // resolveUser caches the user for a minute; each call scripts its own
  h.db = fakePrisma({ "user.upsert": { id: "u1", role: "USER", bannedAt: null }, ...spec });
  const res = await fetch(base + path, { method, headers: auth ? { authorization: `Bearer ${token}` } : {} });
  return { status: res.status, body: await res.json() };
}

describe("/me", () => {
  it("GET /me/points — balance, in stakes, rank, check-in", async () => {
    const r = await call({
      $executeRaw: 0, // signup bonus already granted
      "user.findUniqueOrThrow": { points: 140 },
      "stake.aggregate": { _sum: { amount: 30 } },
      "user.count": 2,
      "pointsEntry.findUnique": null,
      "stake.count": 1,
    }, "/me/points");
    expect(r.status).toBe(200);
    expect(myPointsSchema.parse(r.body)).toEqual({ points: 140, inStakes: 30, rank: 3, checkinAvailable: true });
  });
  it("GET /me/points: no stakes → no rank; ranking counts only users with stakes", async () => {
    let where: unknown;
    const spec: FakeSpec = {
      $executeRaw: 0,
      "user.findUniqueOrThrow": { points: 140 },
      "stake.aggregate": { _sum: { amount: null } },
      "user.count": (a: { where: unknown }) => { where = a.where; return 2; },
      "pointsEntry.findUnique": null,
      "stake.count": 0,
    };
    const r = await call(spec, "/me/points");
    expect(r.body.rank).toBeNull();
    expect(where).toMatchObject({ points: { gt: 140 }, bannedAt: null, stakes: { some: {} } });
  });
  it("GET /me/points: banned → no rank", async () => {
    const r = await call({
      "user.upsert": { id: "u1", role: "USER", bannedAt: new Date() },
      $executeRaw: 0, "user.findUniqueOrThrow": { points: 140 }, "stake.aggregate": { _sum: { amount: 0 } },
      "user.count": 0, "pointsEntry.findUnique": null, "stake.count": 3,
    }, "/me/points");
    expect(r.body.rank).toBeNull();
    expect(r.body.checkinAvailable).toBe(false);
  });
  it("GET /me/points needs sign-in", async () => {
    expect((await call({}, "/me/points", "GET", false)).status).toBe(401);
  });
  it("POST /me/checkin twice a day → second is not granted", async () => {
    let inserts = 0;
    const spec: FakeSpec = {
      // 1st request: bonus insert 0 (had it), check-in insert 1; 2nd request: both 0
      $executeRaw: (a: { sql: string }) => (a.sql.includes("INSERT") ? (++inserts === 2 ? 1 : 0) : 1),
      "user.findUniqueOrThrow": { points: 110 },
    };
    const first = await call(spec, "/me/checkin", "POST");
    expect(checkinSchema.parse(first.body)).toEqual({ granted: true, points: 110 });
    const second = await call(spec, "/me/checkin", "POST");
    expect(second.body.granted).toBe(false);
  });
  it("POST /me/checkin banned → 403", async () => {
    const r = await call({ "user.upsert": { id: "u1", role: "USER", bannedAt: new Date() } }, "/me/checkin", "POST");
    expect(r.status).toBe(403);
  });
  it("GET /me/stakes", async () => {
    const r = await call({
      "stake.findMany": [{
        id: "s1", amount: 25, payout: null, createdAt: new Date(),
        outcome: { id: "o1", label: "Да", labelEn: "Yes" },
        market: { slug: "m", question: "Q?", questionEn: null, status: "OPEN", closesAt: new Date(Date.now() + 1e6) },
      }],
    }, "/me/stakes");
    expect(myStakesSchema.parse(r.body)).toEqual(r.body);
  });
});
