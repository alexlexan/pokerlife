// api/src/routes/markets.test.ts — GET /markets, /markets/:slug, POST /markets/:slug/stakes, /points/leaderboard.
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));
vi.mock("../lib/achievements/on-predictions", () => ({ onStakePlaced: vi.fn(), onMarketSettled: vi.fn() }));

import marketsRouter from "./markets";
import pointsRouter from "./points";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { resetUserCache } from "../lib/users";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";
import { marketRow } from "../../test/contractFixtures";
import { leaderboardSchema, marketDetailSchema, marketsPageSchema, stakePlacedSchema } from "../contracts/markets";

process.env.API_JWT_SECRET = "markets-test-secret";
const token = jwt.sign({ sub: "g-m", email: "a@b.c", name: "Ann" }, "markets-test-secret", {
  issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE, expiresIn: "1h",
});

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/markets", marketsRouter);
  app.use("/points", pointsRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

async function call(spec: FakeSpec, path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}) {
  resetUserCache(); // resolveUser caches the user for a minute; each call scripts its own
  h.db = fakePrisma(spec);
  const res = await fetch(base + path, {
    method: init.method ?? "GET",
    headers: { "content-type": "application/json", ...(init.auth ? { authorization: `Bearer ${token}` } : {}) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  return { status: res.status, body: await res.json() };
}

const user = { "user.upsert": { id: "u1", role: "USER", bannedAt: null } };
const openMarket = { id: "m1", status: "OPEN", closesAt: new Date(Date.now() + 3_600_000), festivalId: null };

describe("GET /markets", () => {
  it("returns the list in contract shape", async () => {
    const r = await call({ "market.findMany": [marketRow] }, "/markets?status=open");
    expect(r.status).toBe(200);
    expect(marketsPageSchema.parse(r.body)).toEqual(r.body);
    expect(r.body.markets[0].pool).toBe(40);
  });
  it("unknown status → 400", async () => {
    expect((await call({}, "/markets?status=drafts")).status).toBe(400);
  });
});

describe("GET /markets/:slug", () => {
  it("detail with recent stakes", async () => {
    const row = { ...marketRow, stakes: [{ outcomeId: "o1", amount: 5, createdAt: new Date(), user: { nickname: null, name: "Ann", avatarUrl: null, image: null, frameId: null, nickStyleId: null, badgeId: null } }] };
    const r = await call({ "market.findFirst": row }, "/markets/kto-vyigraet-main-event");
    expect(r.status).toBe(200);
    expect(marketDetailSchema.parse(r.body)).toEqual(r.body);
  });
  it("recent stakes exclude banned users", async () => {
    let select: any;
    await call({ "market.findFirst": (a: { select: unknown }) => { select = a.select; return { ...marketRow, stakes: [] }; } }, "/markets/kto-vyigraet-main-event");
    expect(select.stakes.where).toEqual({ user: { bannedAt: null } });
  });
  it("missing → 404", async () => {
    expect((await call({ "market.findFirst": null }, "/markets/nope")).status).toBe(404);
  });
});

describe("POST /markets/:slug/stakes", () => {
  const body = { outcomeId: "o1", amount: 25, requestId: "req-12345678" };
  const ok: FakeSpec = {
    ...user,
    "stake.findUnique": null,
    "market.findUnique": openMarket, // unlocked fail-fast read
    $queryRaw: [openMarket], // locked authoritative read
    "marketOutcome.findMany": [{ id: "o1" }, { id: "o2" }],
    $executeRaw: 1,
    "stake.create": { id: "s1" },
    "marketOutcome.update": {},
    "user.findUniqueOrThrow": { points: 75 },
  };
  it("places a stake", async () => {
    const r = await call(ok, "/markets/m/stakes", { method: "POST", body, auth: true });
    expect(r.status).toBe(201);
    expect(stakePlacedSchema.parse(r.body)).toEqual({ stakeId: "s1", balance: 75 });
  });
  it("replay: same user and requestId → the stake already placed", async () => {
    const r = await call({ ...ok, "stake.findUnique": { id: "s-old", userId: "u1" } }, "/markets/m/stakes", { method: "POST", body, auth: true });
    expect(r.status).toBe(201);
    expect(r.body).toEqual({ stakeId: "s-old", balance: 75 });
  });
  it("requestId used by another user → 409 duplicate_request", async () => {
    const r = await call({ ...ok, "stake.findUnique": { id: "s-old", userId: "someone-else" } }, "/markets/m/stakes", { method: "POST", body, auth: true });
    expect(r.status).toBe(409);
    expect(r.body.error).toBe("duplicate_request");
  });
  const keyTaken = (a: { sql: string; values: unknown[] }) => (a.sql.includes("INSERT") && a.values.includes("stake:req-12345678") ? 0 : 1);
  it("racing request with the same requestId (same user) → replay of the winner's stake", async () => {
    let reads = 0;
    // first read (before the debit) finds nothing; after the winner committed, the re-read finds its stake
    const r = await call({ ...ok, $executeRaw: keyTaken, "stake.findUnique": () => (++reads === 1 ? null : { id: "s-win", userId: "u1" }) }, "/markets/m/stakes", { method: "POST", body, auth: true });
    expect(r.status).toBe(201);
    expect(r.body).toEqual({ stakeId: "s-win", balance: 75 });
  });
  it("racing request, winner belongs to someone else (or is invisible) → 409 duplicate_request", async () => {
    for (const winner of [{ id: "s-win", userId: "other" }, null]) {
      let reads = 0;
      const r = await call({ ...ok, $executeRaw: keyTaken, "stake.findUnique": () => (++reads === 1 ? null : winner) }, "/markets/m/stakes", { method: "POST", body, auth: true });
      expect(r.status).toBe(409);
      expect(r.body.error).toBe("duplicate_request");
    }
  });
  it("needs sign-in", async () => {
    expect((await call(ok, "/markets/m/stakes", { method: "POST", body })).status).toBe(401);
  });
  it.each([
    [{ ...body, amount: 0 }],
    [{ ...body, amount: 1.5 }],
    [{ ...body, amount: "10" }],
    [{ ...body, requestId: "x" }],
    [{ amount: 5, requestId: "req-12345678" }],
  ])("bad body %j → 400", async (b) => {
    expect((await call(ok, "/markets/m/stakes", { method: "POST", body: b, auth: true })).status).toBe(400);
  });
  it("banned → 403", async () => {
    const r = await call({ ...ok, "user.upsert": { id: "u1", role: "USER", bannedAt: new Date() } }, "/markets/m/stakes", { method: "POST", body, auth: true });
    expect(r.status).toBe(403);
  });
  it("not enough points → 409", async () => {
    // every INSERT succeeds; only the debit UPDATE (delta −500) finds no row with enough points
    // the failed debit is followed by a compensating DELETE, which finds its row
    const $executeRaw = (a: { sql: string; values: unknown[] }) => (a.sql.includes("INSERT") || a.sql.includes("DELETE") ? 1 : a.values.includes(-500) ? 0 : 1);
    const r = await call({ ...ok, $executeRaw }, "/markets/m/stakes", { method: "POST", body: { ...body, amount: 500 }, auth: true });
    expect(r.status).toBe(409);
    expect(r.body.error).toBe("not_enough_points");
  });
  it("unlocked read: missing or draft → 404, closed → 409, without taking the lock", async () => {
    const noLock = (): never => { throw new Error("lock must not be reached"); };
    const base = { ...ok, $queryRaw: noLock };
    expect((await call({ ...base, "market.findUnique": null }, "/markets/m/stakes", { method: "POST", body, auth: true })).status).toBe(404);
    expect((await call({ ...base, "market.findUnique": { ...openMarket, status: "DRAFT" } }, "/markets/m/stakes", { method: "POST", body, auth: true })).status).toBe(404);
    const closed = await call({ ...base, "market.findUnique": { ...openMarket, closesAt: new Date(Date.now() - 1000) } }, "/markets/m/stakes", { method: "POST", body, auth: true });
    expect(closed.body.error).toBe("market_closed");
  });
  it("closed after the lock (status changed while waiting) → 409 market_closed", async () => {
    const r = await call({ ...ok, $queryRaw: [{ ...openMarket, status: "RESOLVED" }] }, "/markets/m/stakes", { method: "POST", body, auth: true });
    expect(r.body.error).toBe("market_closed");
  });
  it("market missing → 404", async () => {
    const r = await call({ ...ok, $queryRaw: [] }, "/markets/m/stakes", { method: "POST", body, auth: true });
    expect(r.status).toBe(404);
    expect(r.body.error).toBe("not_found");
  });
  it("closed market → 409 market_closed", async () => {
    const r = await call({ ...ok, $queryRaw: [{ ...openMarket, closesAt: new Date(Date.now() - 1000) }] }, "/markets/m/stakes", { method: "POST", body, auth: true });
    expect(r.body.error).toBe("market_closed");
  });
  it("foreign outcome → 400 bad_outcome", async () => {
    const r = await call(ok, "/markets/m/stakes", { method: "POST", body: { ...body, outcomeId: "zzz" }, auth: true });
    expect(r.body.error).toBe("bad_outcome");
  });
});

describe("GET /points/leaderboard", () => {
  it("lists only users with a prediction (filter in the query)", async () => {
    let where: unknown;
    await call({ "user.findMany": (a: { where: unknown }) => { where = a.where; return []; } }, "/points/leaderboard");
    expect(where).toMatchObject({ points: { gt: 0 }, bannedAt: null, stakes: { some: {} } });
  });
  it("ranks by balance", async () => {
    const r = await call({ "user.findMany": [{ nickname: null, name: "A", avatarUrl: null, image: null, frameId: null, nickStyleId: null, badgeId: null, points: 300 }, { nickname: null, name: "B", avatarUrl: null, image: "https://i", frameId: null, nickStyleId: null, badgeId: null, points: 120 }] }, "/points/leaderboard");
    expect(leaderboardSchema.parse(r.body)).toEqual(r.body);
    expect(r.body.leaders.map((l: { rank: number }) => l.rank)).toEqual([1, 2]);
  });
});
