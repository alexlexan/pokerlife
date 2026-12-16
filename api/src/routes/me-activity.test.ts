// api/src/routes/me-activity.test.ts — /me/points/history, /me/predictions, /me/referrals, /me/referrer, /me/counts.
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));
const rc = vi.hoisted(() => ({ recount: vi.fn() }));
vi.mock("../lib/achievements/recount", () => rc);

import meActivityRouter from "./me-activity";
import { requireAuth } from "../middleware/auth";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { resetUserCache } from "../lib/users";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";
import { marketRow } from "../../test/contractFixtures";
import { myCountsSchema, myMarketsSchema, myReferralsSchema, pointsHistorySchema } from "../contracts/activity";

process.env.API_JWT_SECRET = "me-activity-test-secret";
const token = jwt.sign({ sub: "g-ma", email: "a@b.c", name: "Ann" }, "me-activity-test-secret", {
  issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE, expiresIn: "1h",
});

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/me", requireAuth, meActivityRouter); // in the app it sits behind me.ts's requireAuth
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

describe("GET /me/points/history", () => {
  const entries = [
    { id: "e3", delta: 1, reason: "REFERRAL", key: "ref:checkin:u2:2026-12-12", note: "CHECKIN", fromUserId: "u2", marketId: null, createdAt: new Date("2026-12-12T10:00:00Z") },
    { id: "e2", delta: 340, reason: "PAYOUT", key: "settle:s1", note: null, fromUserId: null, marketId: "m1", createdAt: new Date("2026-12-11T10:00:00Z") },
    { id: "e1", delta: -200, reason: "STAKE", key: "stake:req1", note: null, fromUserId: null, marketId: "m1", createdAt: new Date("2026-12-10T10:00:00Z") },
  ];
  it("describes entries: stake outcome, payout market, referral friend", async () => {
    let friendSelect: Record<string, unknown> = {};
    const r = await call({
      "pointsEntry.findMany": entries,
      "market.findMany": [{ id: "m1", slug: "wsop-me", question: "Кто выиграет?", questionEn: "Who wins?" }],
      "stake.findMany": [{ requestId: "req1", outcome: { label: "Негреану", labelEn: "Negreanu" } }],
      "user.findMany": (a: { select: Record<string, unknown> }) => {
        friendSelect = a.select;
        return [{ id: "u2", nickname: "nutsman", name: "Иван", avatarUrl: null, image: null, frameId: null, nickStyleId: null, badgeId: null }];
      },
    }, "/me/points/history?limit=3");
    expect(r.status).toBe(200);
    const body = pointsHistorySchema.parse(r.body);
    expect(body.entries[0]).toMatchObject({ reason: "REFERRAL", friend: { name: "nutsman" }, source: "CHECKIN", market: null });
    expect(body.entries[1]).toMatchObject({ reason: "PAYOUT", market: { slug: "wsop-me" }, outcome: null });
    expect(body.entries[2]).toMatchObject({ reason: "STAKE", outcome: { label: "Негреану" } });
    expect(body.entries.map((e) => e.achievement)).toEqual([null, null, null]);
    expect(body.nextCursor).toBeNull(); // exactly `limit` rows: no extra one, so no next page
    expect("email" in friendSelect).toBe(false);
  });
  it("an ACHIEVEMENT entry names its achievement; a key no longer in the catalog → null", async () => {
    const r = await call({
      "pointsEntry.findMany": [
        { id: "a2", delta: 20, reason: "ACHIEVEMENT", key: "ach:u1:soul:1", note: "soul:1", fromUserId: null, marketId: null, createdAt: new Date("2026-12-13T10:00:00Z") },
        { id: "a1", delta: 600, reason: "ACHIEVEMENT", key: "ach:u1:goat:1", note: "goat:1", fromUserId: null, marketId: null, createdAt: new Date("2026-12-12T10:00:00Z") },
      ],
      "market.findMany": [], "stake.findMany": [], "user.findMany": [], "shopOrder.findMany": [],
    }, "/me/points/history?limit=2");
    const body = pointsHistorySchema.parse(r.body);
    expect(body.entries[0]).toMatchObject({ reason: "ACHIEVEMENT", achievement: { key: "soul", title: "Душа компании", titleEn: "Life of the party" }, shopItem: null });
    expect(body.entries[1].achievement).toBeNull();
  });
  it("fetches limit + 1 after the cursor and returns limit; nextCursor = the last returned row", async () => {
    let args: Record<string, unknown> = {};
    const r = await call({
      "pointsEntry.findMany": (a: Record<string, unknown>) => { args = a; return entries; },
      "market.findMany": [{ id: "m1", slug: "wsop-me", question: "Q", questionEn: null }],
      "stake.findMany": [],
      "user.findMany": [{ id: "u2", nickname: "nutsman", name: "Иван", avatarUrl: null, image: null, frameId: null, nickStyleId: null, badgeId: null }],
    }, "/me/points/history?limit=2&cursor=e9");
    const body = pointsHistorySchema.parse(r.body);
    expect(body.entries.map((e) => e.id)).toEqual(["e3", "e2"]);
    expect(body.nextCursor).toBe("e2");
    expect(args).toMatchObject({
      where: { userId: "u1" },
      take: 3,
      cursor: { id: "e9" },
      skip: 1,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
  });
  it("names the shop item of SPEND and shop REFUND entries; other entries have none", async () => {
    let orderArgs: Record<string, unknown> = {};
    const r = await call({
      "pointsEntry.findMany": [
        { id: "e4", delta: 1500, reason: "REFUND", key: "shop-refund:o1", note: "shop: no tournament", fromUserId: null, marketId: null, createdAt: new Date("2026-12-13T10:00:00Z") },
        { id: "e3", delta: -1500, reason: "SPEND", key: "shop:r1", note: "ticket-5", fromUserId: null, marketId: null, createdAt: new Date("2026-12-12T10:00:00Z") },
        { id: "e2", delta: 50, reason: "REFUND", key: "settle:s1", note: null, fromUserId: null, marketId: null, createdAt: new Date("2026-12-11T10:00:00Z") },
        { id: "e1", delta: -300, reason: "SPEND", key: "shop:r0", note: "gone-item", fromUserId: null, marketId: null, createdAt: new Date("2026-12-10T10:00:00Z") },
      ],
      "shopOrder.findMany": (a: Record<string, unknown>) => { orderArgs = a; return [{ id: "o1", itemId: "ticket-5" }]; },
      "market.findMany": [], "stake.findMany": [], "user.findMany": [],
    }, "/me/points/history");
    expect(r.status).toBe(200);
    const body = pointsHistorySchema.parse(r.body);
    const ticket = { id: "ticket-5", title: "Билет или бэкинг $5", titleEn: "Ticket or backing $5" };
    expect(body.entries.map((e) => e.shopItem)).toEqual([ticket, ticket, null, null]);
    expect(orderArgs).toMatchObject({ where: { id: { in: ["o1"] } } });
    expect(Object.keys(r.body.entries[0])).not.toContain("key"); // raw key/note stay internal
    expect(Object.keys(r.body.entries[0])).not.toContain("note");
  });
  it("nextCursor is null on the last page", async () => {
    const r = await call({ "pointsEntry.findMany": [], "market.findMany": [], "stake.findMany": [], "user.findMany": [] }, "/me/points/history");
    expect(r.body).toEqual({ entries: [], nextCursor: null });
  });
});

describe("GET /me/predictions", () => {
  const stake = (id: string, marketId: string, slug: string, createdAt: string) => ({
    id, amount: 50, payout: null, createdAt: new Date(createdAt), marketId,
    outcome: { id: "o1", label: "Да", labelEn: "Yes" },
    market: { slug, question: "Q " + slug, questionEn: null, status: "OPEN", closesAt: new Date(Date.now() + 3_600_000) },
  });
  it("returns my markets as cards (newest stake first) plus my stakes in them", async () => {
    let groupArgs: Record<string, unknown> = {};
    let stakeArgs: Record<string, unknown> = {};
    const r = await call({
      // the 50 most recent markets I staked in, newest first: m2 comes before m1
      "stake.groupBy": (a: Record<string, unknown>) => { groupArgs = a; return [{ marketId: "m2", _max: { createdAt: new Date() } }, { marketId: "m1", _max: { createdAt: new Date() } }]; },
      // all my stakes in them, newest first, as the database answers `orderBy createdAt desc`
      "stake.findMany": (a: Record<string, unknown>) => {
        stakeArgs = a;
        return [
          stake("s3", "m2", "second", "2026-12-12T10:00:00Z"),
          stake("s2", "m1", "first", "2026-12-11T10:00:00Z"),
          stake("s1", "m2", "second", "2026-12-10T10:00:00Z"),
        ];
      },
      // the database returns rows in any order; the route must put them in stake order
      "market.findMany": [
        { ...marketRow, id: "m1", slug: "first" },
        { ...marketRow, id: "m2", slug: "second" },
      ],
    }, "/me/predictions");
    expect(r.status).toBe(200);
    const body = myMarketsSchema.parse(r.body);
    expect(body.markets.map((m) => m.slug)).toEqual(["second", "first"]);
    expect(body.stakes.map((s) => s.id)).toEqual(["s3", "s2", "s1"]);
    expect(body.stakes[0].market.slug).toBe("second");
    expect("marketId" in body.stakes[0]).toBe(false);
    expect(groupArgs).toMatchObject({ by: ["marketId"], where: { userId: "u1" }, orderBy: { _max: { createdAt: "desc" } }, take: 50 });
    // every stake of these markets, however many there are: no take
    expect(stakeArgs.where).toEqual({ userId: "u1", marketId: { in: ["m2", "m1"] } });
    expect(stakeArgs.take).toBeUndefined();
  });
  it("no stakes → empty lists", async () => {
    const r = await call({ "stake.groupBy": [], "stake.findMany": [], "market.findMany": [] }, "/me/predictions");
    expect(myMarketsSchema.parse(r.body)).toEqual({ markets: [], stakes: [] });
  });
});

describe("GET /me/referrals", () => {
  it("counts friends and sums REFERRAL points", async () => {
    let friendSelect: Record<string, unknown> = {};
    const r = await call({
      "user.findUniqueOrThrow": { refCode: "k7f3m2ab" },
      "user.count": 4,
      "pointsEntry.aggregate": { _sum: { delta: 312 } },
      "user.findMany": (a: { select: Record<string, unknown> }) => {
        friendSelect = a.select;
        return [{ nickname: "nutsman", name: "Иван", avatarUrl: null, image: "https://g/1.jpg", frameId: null, nickStyleId: null, badgeId: null }];
      },
    }, "/me/referrals");
    expect(myReferralsSchema.parse(r.body)).toEqual({ code: "k7f3m2ab", count: 4, earned: 312, friends: [{ name: "nutsman", image: "https://g/1.jpg", look: { frame: null, nick: null, badge: null } }] });
    expect("email" in friendSelect).toBe(false);
  });
  it("creates the code on the first visit", async () => {
    let data: { refCode?: string } | undefined;
    const r = await call({
      "user.findUniqueOrThrow": { refCode: null },
      "user.updateMany": (a: { data: { refCode: string } }) => { data = a.data; return { count: 1 }; },
      "user.count": 0,
      "pointsEntry.aggregate": { _sum: { delta: null } },
      "user.findMany": [],
    }, "/me/referrals");
    expect(r.body.code).toMatch(/^[a-z0-9]{8}$/);
    expect(data?.refCode).toBe(r.body.code);
  });
});

describe("POST /me/referrer", () => {
  const meRow = { id: "u1", referredById: null, createdAt: new Date() };
  const inviterRow = { id: "u9", bannedAt: null, referredById: null };
  /** Inside the claim's transaction: both rows as re-read under the lock. */
  const locked = (me: Record<string, unknown> = {}, inviter: Record<string, unknown> = {}) =>
    [{ ...meRow, bannedAt: null, ...me }, { ...inviterRow, createdAt: new Date(), ...inviter }];

  it("links in one transaction: both users locked (id order), re-read, linked, the inviter's «Рекрутер» recounted", async () => {
    const ops: string[] = [];
    rc.recount.mockReset();
    rc.recount.mockImplementation((_tx: unknown, key: string, id: string) => { ops.push(`recount ${key} ${id}`); });
    let data: unknown;
    const r = await call({
      "user.findUniqueOrThrow": meRow,
      "user.findUnique": inviterRow,
      $queryRaw: (sql: string, values: unknown[]) => { ops.push(`${sql.includes("FOR UPDATE") ? "lock" : sql} ${JSON.stringify(values)}`); return []; },
      "user.findMany": () => { ops.push("read"); return locked(); },
      "user.updateMany": (a: { where: unknown; data: unknown }) => { ops.push("update"); data = a; return { count: 1 }; },
    }, "/me/referrer", "POST", true, { code: "k7f3m2ab" });
    expect(r.body).toEqual({ linked: true, reason: null });
    expect(ops).toEqual(['lock [["u1","u9"]]', "read", "update", "recount recruiter u9"]);
    expect(data).toMatchObject({ where: { id: "u1", referredById: null }, data: { referredById: "u9", referredAt: expect.any(Date) } });
  });
  it("the inviter linked to me meanwhile (re-read under the lock) → cycle, nothing written", async () => {
    rc.recount.mockReset();
    const update = vi.fn();
    const r = await call({
      "user.findUniqueOrThrow": meRow,
      "user.findUnique": inviterRow,
      $queryRaw: [],
      "user.findMany": locked({}, { referredById: "u1" }),
      "user.updateMany": update,
    }, "/me/referrer", "POST", true, { code: "k7f3m2ab" });
    expect(r.body).toEqual({ linked: false, reason: "cycle" });
    expect(update).not.toHaveBeenCalled();
    expect(rc.recount).not.toHaveBeenCalled();
  });
  it("another tab linked first (re-read) → already", async () => {
    const r = await call({
      "user.findUniqueOrThrow": meRow,
      "user.findUnique": inviterRow,
      $queryRaw: [],
      "user.findMany": locked({ referredById: "u7" }),
    }, "/me/referrer", "POST", true, { code: "k7f3m2ab" });
    expect(r.body).toEqual({ linked: false, reason: "already" });
  });
  it("answers why it did not link", async () => {
    const r = await call({
      "user.findUniqueOrThrow": { id: "u1", referredById: null, createdAt: new Date() },
      "user.findUnique": null,
    }, "/me/referrer", "POST", true, { code: "zzzzzzzz" });
    expect(r.body).toEqual({ linked: false, reason: "unknown" });
  });
  it("a malformed code → 400", async () => {
    const r = await call({}, "/me/referrer", "POST", true, { code: "x" });
    expect(r.status).toBe(400);
  });
});

describe("GET /me/counts", () => {
  it("counts my markets still waiting for a result and all my subscriptions", async () => {
    let where: unknown;
    let subWhere: unknown;
    const r = await call({
      "market.count": (a: { where: unknown }) => { where = a.where; return 3; },
      "subscription.count": (a: { where: unknown }) => { subWhere = a.where; return 14; },
    }, "/me/counts");
    expect(myCountsSchema.parse(r.body)).toEqual({ predictions: 3, subscriptions: 14 });
    expect(where).toEqual({ status: { in: ["OPEN", "CLOSED"] }, stakes: { some: { userId: "u1" } } });
    expect(subWhere).toEqual({ userId: "u1" });
  });
});

describe("auth", () => {
  it("every route needs a token", async () => {
    expect((await call({}, "/me/predictions", "GET", false)).status).toBe(401);
  });
});
