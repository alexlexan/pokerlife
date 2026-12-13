// api/src/routes/agent/markets.test.ts
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../../lib/prisma", () => ({ get prisma() { return h.db; } }));
vi.mock("../../lib/achievements/on-predictions", () => ({ onStakePlaced: vi.fn(), onMarketSettled: vi.fn() }));

import agentRouter from "./index";
import { errorHandler } from "../../middleware/errorHandler";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/agent", agentRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));
beforeEach(() => { process.env.AGENT_SECRET = "agent-secret"; });

async function call(spec: FakeSpec, path: string, method = "GET", body?: unknown) {
  h.db = fakePrisma(spec);
  const res = await fetch(base + path, {
    method,
    headers: { "content-type": "application/json", "x-agent-secret": "agent-secret" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const future = new Date(Date.now() + 86_400_000).toISOString();
const create = {
  kind: "YES_NO", question: "Россиянин выиграет Main Event?", closesAt: future, createdBy: "data-desk",
  festival: "wsop-paradise-2026", outcomes: [{ label: "Да", labelEn: "Yes" }, { label: "Нет", labelEn: "No" }],
};

describe("POST /agent/markets", () => {
  it("creates a DRAFT with outcomes in order", async () => {
    let data: Record<string, any> = {};
    const r = await call({
      "festival.findUnique": { id: "f1" },
      "market.findUnique": null,
      "market.create": (a: { data: unknown }) => { data = a.data; return { slug: "rossiyanin-vyigraet-main-event", status: "DRAFT" }; },
    }, "/agent/markets", "POST", create);
    expect(r.status).toBe(201);
    expect(data).toMatchObject({ status: "DRAFT", festivalId: "f1", createdBy: "data-desk", kind: "YES_NO" });
    expect(data.outcomes.create).toEqual([
      { label: "Да", labelEn: "Yes", playerId: null, sort: 0 },
      { label: "Нет", labelEn: "No", playerId: null, sort: 1 },
    ]);
  });
  it("never takes the reserved slug \"leaderboard\"", async () => {
    let data: Record<string, any> = {};
    await call({
      "festival.findUnique": { id: "f1" },
      "market.findUnique": null,
      "market.create": (a: { data: unknown }) => { data = a.data; return { slug: "x", status: "DRAFT" }; },
    }, "/agent/markets", "POST", { ...create, question: "Leaderboard" });
    expect(data.slug).toMatch(/^leaderboard-[0-9a-f]{6}$/);
  });
  it("retries once with a suffix when the slug unique constraint races (P2002)", async () => {
    const slugs: string[] = [];
    const r = await call({
      "festival.findUnique": { id: "f1" },
      "market.findUnique": null,
      "market.create": (a: { data: { slug: string } }) => {
        slugs.push(a.data.slug);
        if (slugs.length === 1) throw Object.assign(new Error("unique"), { code: "P2002" });
        return { slug: a.data.slug, status: "DRAFT" };
      },
    }, "/agent/markets", "POST", create);
    expect(r.status).toBe(201);
    expect(slugs[0]).toBe("rossiyanin-vyigraet-main-event");
    expect(slugs[1]).toMatch(/^rossiyanin-vyigraet-main-event-[0-9a-f]{6}$/);
  });
  it.each([
    [{ ...create, outcomes: [{ label: "Да" }] }, /2 outcomes/],
    [{ ...create, outcomes: [{ label: "Да" }, { label: "да" }] }, /unique/],
    [{ ...create, closesAt: "2020-01-01T00:00:00Z" }, /future/],
    [{ ...create, question: "" }, /question/],
  ])("rejects %#", async (b, msg) => {
    const r = await call({ "festival.findUnique": { id: "f1" }, "market.findUnique": null }, "/agent/markets", "POST", b);
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(msg);
  });
  it("unknown festival → 400", async () => {
    const r = await call({ "festival.findUnique": null }, "/agent/markets", "POST", create);
    expect(r.body.message).toMatch(/unknown festival/);
  });
});

describe("status changes", () => {
  it("open: DRAFT → OPEN", async () => {
    const r = await call({
      "market.findUnique": { id: "m1", slug: "m", status: "DRAFT", closesAt: new Date(future) },
      "market.updateMany": { count: 1 },
    }, "/agent/markets/m/open", "POST");
    expect(r.body).toEqual({ slug: "m", status: "OPEN" });
  });
  it("close lost the race to a settlement (updateMany count 0) → 409", async () => {
    const r = await call({
      "market.findUnique": { id: "m1", slug: "m", status: "OPEN", closesAt: new Date(future) },
      "market.updateMany": { count: 0 },
    }, "/agent/markets/m/close", "POST");
    expect(r.status).toBe(409);
    expect(r.body.error).toBe("bad_status");
  });
  it("open a non-draft → 409", async () => {
    const r = await call({ "market.findUnique": { id: "m1", slug: "m", status: "OPEN", closesAt: new Date(future) } }, "/agent/markets/m/open", "POST");
    expect(r.status).toBe(409);
  });
  it("resolve pays the winners", async () => {
    const applied: unknown[][] = [];
    const r = await call({
      "market.findUnique": { id: "m1", status: "CLOSED", outcomes: [{ id: "o1", label: "Да", labelEn: "Yes" }, { id: "o2", label: "Нет", labelEn: null }] },
      "stake.findMany": [{ id: "s1", userId: "u1", outcomeId: "o1", amount: 10 }, { id: "s2", userId: "u2", outcomeId: "o2", amount: 30 }],
      "stake.update": {},
      "user.findUnique": null, // no inviter
      "user.findMany": [], $queryRaw: [], // settle locks stakers + inviters first
      $executeRaw: (a: { sql: string; values: unknown[] }) => { applied.push(a.values); return 1; },
      "market.updateMany": { count: 1 },
    }, "/agent/markets/m/resolve", "POST", { winner: "Да" });
    expect(r.body).toEqual({ slug: "m", status: "RESOLVED", stakes: 2, paid: 40, burned: 0, refund: false });
    expect(applied.some((v) => v.includes("settle:s1") && v.includes(40))).toBe(true);
  });
  it("payout of a deleted user is burned; an already-applied key is not counted as paid", async () => {
    const market = { id: "m1", status: "OPEN", outcomes: [{ id: "o1", label: "Да", labelEn: null }, { id: "o2", label: "Нет", labelEn: null }] };
    const stakes = [
      { id: "s1", userId: null, outcomeId: "o1", amount: 10 },
      { id: "s2", userId: "u2", outcomeId: "o1", amount: 10 },
      { id: "s3", userId: "u3", outcomeId: "o2", amount: 20 },
    ];
    const r = await call({
      "market.findUnique": market, "market.updateMany": { count: 1 }, "stake.findMany": stakes, "stake.update": {},
      "user.findMany": [], $queryRaw: [], "user.findUnique": null,
      $executeRaw: 0, // every settle:<id> key was already applied
    }, "/agent/markets/m/resolve", "POST", { winner: "Да" });
    expect(r.body).toMatchObject({ paid: 0, burned: 20 });
  });
  it("resolve twice → 409", async () => {
    const r = await call({ "market.findUnique": { id: "m1", status: "RESOLVED", outcomes: [] } }, "/agent/markets/m/resolve", "POST", { winner: "Да" });
    expect(r.status).toBe(409);
  });
  it("settle lost the race for the market row (count 0) → 409", async () => {
    const r = await call({
      "market.findUnique": { id: "m1", status: "OPEN", outcomes: [{ id: "o1", label: "Да", labelEn: null }] },
      "market.updateMany": { count: 0 },
    }, "/agent/markets/m/resolve", "POST", { winner: "Да" });
    expect(r.status).toBe(409);
    expect(r.body.error).toBe("not_settleable");
  });
  it("void refunds", async () => {
    const r = await call({
      "market.findUnique": { id: "m1", status: "OPEN", outcomes: [] },
      "stake.findMany": [{ id: "s1", userId: "u1", outcomeId: "o1", amount: 10 }],
      "stake.update": {}, $executeRaw: 1, "market.updateMany": { count: 1 }, "user.findMany": [], $queryRaw: [],
    }, "/agent/markets/m/void", "POST");
    expect(r.body).toMatchObject({ status: "VOID", paid: 10, refund: true });
  });
});

describe("validation", () => {
  const base = { "festival.findUnique": { id: "f1" }, "market.findUnique": null };
  it("unknown ?status= → 400", async () => {
    expect((await call({}, "/agent/markets?status=bogus")).body.error).toBe("invalid_status");
  });
  it.each([
    [{ ...create, question: "x".repeat(301) }, /question/],
    [{ ...create, outcomes: Array.from({ length: 51 }, (_, i) => ({ label: `o${i}` })) }, /at most 50/],
    [{ ...create, outcomes: [{ label: "x".repeat(121) }, { label: "b" }] }, /label/],
  ])("limits %#", async (b, msg) => {
    const r = await call(base, "/agent/markets", "POST", b);
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(msg);
  });
});

describe("points", () => {
  it("adjust is capped at 100000", async () => {
    const r = await call({}, "/agent/points/adjust", "POST", { user: "a@b.c", delta: 100_001, note: "x" });
    expect(r.status).toBe(400);
  });
  it("adjust by email", async () => {
    const r = await call({ "user.findFirst": { id: "u1" }, $executeRaw: 1, "user.findUniqueOrThrow": { points: 90 } },
      "/agent/points/adjust", "POST", { user: "a@b.c", delta: -10, note: "ошибочный расчёт рынка m" });
    expect(r.body).toEqual({ userId: "u1", points: 90 });
  });
  it("adjust needs a note", async () => {
    const r = await call({}, "/agent/points/adjust", "POST", { user: "a@b.c", delta: 5 });
    expect(r.status).toBe(400);
  });
  it("check lists balance mismatches", async () => {
    const r = await call({ $queryRaw: [{ id: "u1", points: 10, ledger: 20 }] }, "/agent/points/check");
    expect(r.body).toEqual({ ok: false, mismatches: [{ id: "u1", points: 10, ledger: 20 }] });
  });
});
