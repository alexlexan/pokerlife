// api/src/routes/me.test.ts
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import sharp from "sharp";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));
const daily = vi.hoisted(() => ({ onCheckin: vi.fn(), onQuizPassed: vi.fn(), onCommentCreated: vi.fn() }));
vi.mock("../lib/achievements/on-daily", () => daily);
const rc = vi.hoisted(() => ({ recount: vi.fn() }));
vi.mock("../lib/achievements/recount", () => rc);
const bf = vi.hoisted(() => ({ ensureAchievements: vi.fn().mockResolvedValue(false) }));
vi.mock("../lib/achievements/backfill", () => bf);
const s3 = vi.hoisted(() => ({ on: true, uploads: [] as { key: string; type: string }[], bodies: [] as Buffer[], deleted: [] as string[] }));
vi.mock("../lib/s3", () => ({
  s3Configured: () => s3.on,
  uploadBuffer: async (b: Buffer, key: string, type: string) => { s3.uploads.push({ key, type }); s3.bodies.push(b); return `https://cdn.test/${key}`; },
  ownKeyOf: (url: string | null | undefined, prefix: string) => {
    const key = url?.startsWith("https://cdn.test/") ? url.slice("https://cdn.test/".length) : null;
    return key?.startsWith(prefix) ? key : null;
  },
  deleteKey: async (key: string) => { s3.deleted.push(key); },
}));

// count resolveUser calls: /me/* (me-activity included) must authenticate once per request
const users = vi.hoisted(() => ({ resolves: 0 }));
vi.mock("../lib/users", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/users")>();
  return { ...actual, resolveUser: (c: Parameters<typeof actual.resolveUser>[0]) => { users.resolves++; return actual.resolveUser(c); } };
});

import meRouter, { avatarLimiter } from "./me";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { resetUserCache } from "../lib/users";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";
import { checkinSchema, myPointsSchema, myStakesSchema } from "../contracts/markets";
import { myQuizzesSchema, quizResultSchema } from "../contracts/learn";
import { myProfileSchema } from "../contracts/profile";
import { Prisma } from "../generated/prisma/client";
import { answerOf, pickQuiz } from "../lib/learn/quiz";
import { QUIZ_DEALS } from "../lib/learn/quiz-deals";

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
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

async function call(spec: FakeSpec, path: string, method = "GET", auth = true, body?: unknown) {
  resetUserCache(); // resolveUser caches the user for a minute; each call scripts its own
  // check-in/quiz lock {user, inviter} first (lockWithInviter): no inviter and an empty lock answer by default
  h.db = fakePrisma({ "user.upsert": { id: "u1", role: "USER", bannedAt: null }, "user.findUnique": null, $queryRaw: [], ...spec });
  const res = await fetch(base + path, { method, headers: { ...(auth ? { authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body) });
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
  it("GET /me/points counts my achievements in the background (not for a banned user; a failure is only logged)", async () => {
    const spec: FakeSpec = {
      $executeRaw: 0, "user.findUniqueOrThrow": { points: 140 }, "stake.aggregate": { _sum: { amount: 0 } },
      "user.count": 0, "pointsEntry.findUnique": null, "stake.count": 0,
    };
    bf.ensureAchievements.mockReset();
    bf.ensureAchievements.mockResolvedValue(true);
    expect((await call(spec, "/me/points")).status).toBe(200);
    expect(bf.ensureAchievements).toHaveBeenCalledWith("u1");
    bf.ensureAchievements.mockReset();
    await call({ ...spec, "user.upsert": { id: "u1", role: "USER", bannedAt: new Date() } }, "/me/points");
    expect(bf.ensureAchievements).not.toHaveBeenCalled();
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    bf.ensureAchievements.mockRejectedValue(new Error("lock timeout"));
    expect((await call(spec, "/me/points")).status).toBe(200);
    await new Promise((r) => setTimeout(r, 0));
    expect(err).toHaveBeenCalled();
    err.mockRestore();
    bf.ensureAchievements.mockReset();
    bf.ensureAchievements.mockResolvedValue(false);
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
  it("me-activity routes are served by meRouter and authenticate once per request", async () => {
    users.resolves = 0;
    const r = await call({ "market.count": 2, "subscription.count": 4 }, "/me/counts");
    expect(r.body).toEqual({ predictions: 2, subscriptions: 4 });
    expect(users.resolves).toBe(1);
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
      "user.findUnique": null, // no inviter
    };
    const first = await call(spec, "/me/checkin", "POST");
    expect(checkinSchema.parse(first.body)).toEqual({ granted: true, points: 110 });
    const second = await call(spec, "/me/checkin", "POST");
    expect(second.body.granted).toBe(false);
  });
  it("POST /me/checkin credits 10% to the inviter (key ref:checkin:<user>:<day>)", async () => {
    const inserts: unknown[][] = [];
    const r = await call({
      $executeRaw: (a: { sql: string; values: unknown[] }) => { if (a.sql.includes("INSERT")) inserts.push(a.values); return 1; },
      "user.findUniqueOrThrow": { points: 110 },
      "user.findUnique": { bannedAt: null, referredById: "inviter", referredBy: { bannedAt: null } },
    }, "/me/checkin", "POST");
    expect(r.body.granted).toBe(true);
    const share = inserts.find((v) => v.includes(`ref:checkin:u1:${new Date().toISOString().slice(0, 10)}`));
    expect(share).toBeTruthy();
    expect(share).toContain("inviter");
    expect(share).toContain(1);
  });
  it("POST /me/checkin locks {user, inviter} in id order before the first balance write", async () => {
    const log: { sql: string; values: unknown[] }[] = [];
    await call({
      $queryRaw: (sql: string, values: unknown[]) => { log.push({ sql, values }); return []; },
      $executeRaw: (a: { sql: string; values: unknown[] }) => { log.push(a); return 1; },
      "user.findUniqueOrThrow": { points: 110 },
      "user.findUnique": { bannedAt: null, referredById: "inviter", referredBy: { bannedAt: null } },
    }, "/me/checkin", "POST");
    const lock = log.findIndex((c) => c.sql.includes('ORDER BY "id" FOR UPDATE'));
    expect(lock).toBeGreaterThanOrEqual(0);
    expect(lock).toBeLessThan(log.findIndex((c) => c.sql.includes("INSERT")));
    expect([...(log[lock].values[0] as string[])].sort()).toEqual(["inviter", "u1"]);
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

describe("POST /me/quiz", () => {
  // a real served run: ids carry the per-request transform, the server rebuilds and regrades them
  const right = pickQuiz(() => 0.3).map((d) => ({ id: d.id, answer: d.answer }));
  it("400 on malformed body", async () => {
    const r = await call({}, "/me/quiz", "POST", true, { answers: "x" });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("invalid_body");
  });
  it("returns {awarded:false} for a wrong set and does not touch points", async () => {
    const wrong = right.map((a, i) => (i === 0 ? { ...a, answer: a.answer === 0 ? (1 as const) : (0 as const) } : a));
    const sqls: string[] = [];
    const r = await call({
      $executeRaw: (a: { sql: string }) => { sqls.push(a.sql); return 0; }, // signup bonus already granted
      "user.findUniqueOrThrow": { points: 120 },
    }, "/me/quiz", "POST", true, { answers: wrong });
    expect(r.status).toBe(200);
    expect(quizResultSchema.parse(r.body)).toEqual({ perfect: false, awarded: false, points: 120 });
    expect(sqls).toHaveLength(1); // only the signup-bonus attempt
  });
  it("grants +10 once for a correct 10/10 (key quiz:<user>)", async () => {
    const calls: { sql: string; values: unknown[] }[] = [];
    const r = await call({
      $executeRaw: (a: { sql: string; values: unknown[] }) => { calls.push(a); return 1; },
      "user.findUniqueOrThrow": { points: 120 },
      "user.findUnique": null, // no inviter
    }, "/me/quiz", "POST", true, { answers: right });
    expect(r.status).toBe(200);
    expect(quizResultSchema.parse(r.body)).toEqual({ perfect: true, awarded: true, points: 120 });
    const quiz = calls.find((c) => c.values.includes("quiz:u1"));
    expect(quiz).toBeTruthy();
    expect(quiz!.values).toContain(10);
    expect(quiz!.values).toContain("QUIZ");
  });
  it("a perfect quiz credits 10% to the inviter (key ref:quiz:<user>)", async () => {
    const inserts: unknown[][] = [];
    const r = await call({
      $executeRaw: (a: { sql: string; values: unknown[] }) => { if (a.sql.includes("INSERT")) inserts.push(a.values); return 1; },
      "user.findUniqueOrThrow": { points: 120 },
      "user.findUnique": { bannedAt: null, referredById: "inviter", referredBy: { bannedAt: null } },
    }, "/me/quiz", "POST", true, { answers: right });
    expect(r.body.awarded).toBe(true);
    const share = inserts.find((v) => v.includes("ref:quiz:u1"));
    expect(share).toBeTruthy();
    expect(share).toContain("inviter");
  });
  it("locks {user, inviter} in id order before the first balance write", async () => {
    const log: { sql: string; values: unknown[] }[] = [];
    await call({
      $queryRaw: (sql: string, values: unknown[]) => { log.push({ sql, values }); return []; },
      $executeRaw: (a: { sql: string; values: unknown[] }) => { log.push(a); return 1; },
      "user.findUniqueOrThrow": { points: 120 },
      "user.findUnique": { bannedAt: null, referredById: "inviter", referredBy: { bannedAt: null } },
    }, "/me/quiz", "POST", true, { answers: right });
    const lock = log.findIndex((c) => c.sql.includes('ORDER BY "id" FOR UPDATE'));
    expect(lock).toBeGreaterThanOrEqual(0);
    expect(lock).toBeLessThan(log.findIndex((c) => c.sql.includes("INSERT")));
    expect([...(log[lock].values[0] as string[])].sort()).toEqual(["inviter", "u1"]);
  });
  it("a perfect quiz calls onQuizPassed; an imperfect one doesn't", async () => {
    daily.onQuizPassed.mockClear();
    const wrong = right.map((a, i) => (i === 0 ? { ...a, answer: a.answer === 0 ? (1 as const) : (0 as const) } : a));
    await call({ $executeRaw: 0, "user.findUniqueOrThrow": { points: 120 } }, "/me/quiz", "POST", true, { answers: wrong });
    expect(daily.onQuizPassed).not.toHaveBeenCalled();
    await call({ $executeRaw: 1, "user.findUniqueOrThrow": { points: 120 }, "user.findUnique": null }, "/me/quiz", "POST", true, { answers: right });
    expect(daily.onQuizPassed).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ userId: "u1" }));
  });
  it("bare base ids (not issued by GET /learn/quiz) are not a 10/10", async () => {
    const bare = QUIZ_DEALS.slice(0, 10).map((d) => ({ id: d.id, answer: answerOf(d) }));
    const r = await call({ $executeRaw: 0, "user.findUniqueOrThrow": { points: 120 } }, "/me/quiz", "POST", true, { answers: bare });
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ perfect: false, awarded: false, points: 120 });
  });
  it("one base deal twice in a run is not a 10/10", async () => {
    const twice = [...right.slice(0, 9), right[0]];
    const r = await call({ $executeRaw: 0, "user.findUniqueOrThrow": { points: 120 } }, "/me/quiz", "POST", true, { answers: twice });
    expect(r.body).toEqual({ perfect: false, awarded: false, points: 120 });
  });
  it("a repeated 10/10 is not awarded again", async () => {
    const r = await call({
      $executeRaw: 0, // every insert hits the existing key
      "user.findUniqueOrThrow": { points: 130 },
    }, "/me/quiz", "POST", true, { answers: right });
    expect(r.body).toEqual({ perfect: true, awarded: false, points: 130 });
  });
  it("403 for banned users", async () => {
    const r = await call({ "user.upsert": { id: "u1", role: "USER", bannedAt: new Date() } }, "/me/quiz", "POST", true, { answers: right });
    expect(r.status).toBe(403);
    expect(r.body.error).toBe("banned");
  });
  it("needs sign-in", async () => {
    expect((await call({}, "/me/quiz", "POST", false, { answers: right })).status).toBe(401);
  });
  const razz = pickQuiz(() => 0.3, "razz").map((d) => ({ id: d.id, answer: d.answer }));
  it("another game: +10 and the referral share under quiz:<game>:<user>, onQuizPassed with the game", async () => {
    daily.onQuizPassed.mockClear();
    const inserts: unknown[][] = [];
    const r = await call({
      $executeRaw: (a: { sql: string; values: unknown[] }) => { if (a.sql.includes("INSERT")) inserts.push(a.values); return 1; },
      "user.findUniqueOrThrow": { points: 120 },
      "user.findUnique": { bannedAt: null, referredById: "inviter", referredBy: { bannedAt: null } },
    }, "/me/quiz", "POST", true, { game: "razz", answers: razz });
    expect(quizResultSchema.parse(r.body)).toEqual({ perfect: true, awarded: true, points: 120 });
    const own = inserts.find((v) => v.includes("quiz:razz:u1"));
    expect(own).toContain(10);
    expect(own).toContain("QUIZ");
    expect(inserts.find((v) => v.includes("ref:quiz:razz:u1"))).toContain("inviter");
    expect(inserts.some((v) => v.includes("quiz:u1"))).toBe(false);
    expect(daily.onQuizPassed).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ userId: "u1", game: "razz" }));
  });
  it("no game is hold'em: onQuizPassed gets game holdem", async () => {
    daily.onQuizPassed.mockClear();
    await call({ $executeRaw: 1, "user.findUniqueOrThrow": { points: 120 }, "user.findUnique": null }, "/me/quiz", "POST", true, { answers: right });
    expect(daily.onQuizPassed).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ game: "holdem" }));
  });
  it("deals of another game are not a 10/10", async () => {
    const r = await call({ $executeRaw: 0, "user.findUniqueOrThrow": { points: 120 } }, "/me/quiz", "POST", true, { game: "omaha", answers: razz });
    expect(r.body).toEqual({ perfect: false, awarded: false, points: 120 });
    const h = await call({ $executeRaw: 0, "user.findUniqueOrThrow": { points: 120 } }, "/me/quiz", "POST", true, { answers: razz });
    expect(h.body.perfect).toBe(false);
  });
  it("an unknown game → 400", async () => {
    const r = await call({}, "/me/quiz", "POST", true, { game: "poker", answers: right });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("invalid_body");
  });
  const stud = pickQuiz(() => 0.3, "stud").map((d) => ({ id: d.id, answer: d.answer }));
  const hiLo = pickQuiz(() => 0.3, "omaha-hi-lo");
  it("stud: single correct answers are a 10/10", async () => {
    const r = await call({
      $executeRaw: 1, "user.findUniqueOrThrow": { points: 120 }, "user.findUnique": null,
    }, "/me/quiz", "POST", true, { game: "stud", answers: stud });
    expect(quizResultSchema.parse(r.body)).toEqual({ perfect: true, awarded: true, points: 120 });
  });
  it("omaha-hi-lo: an answer per step is a 10/10 under quiz:omaha-hi-lo:<user>", async () => {
    const inserts: unknown[][] = [];
    const answers = hiLo.map((d) => ({ id: d.id, answer: d.steps.map((s) => s.answer) }));
    const r = await call({
      $executeRaw: (a: { sql: string; values: unknown[] }) => { if (a.sql.includes("INSERT")) inserts.push(a.values); return 1; },
      "user.findUniqueOrThrow": { points: 120 },
      "user.findUnique": null,
    }, "/me/quiz", "POST", true, { game: "omaha-hi-lo", answers });
    expect(quizResultSchema.parse(r.body)).toEqual({ perfect: true, awarded: true, points: 120 });
    expect(inserts.find((v) => v.includes("quiz:omaha-hi-lo:u1"))).toContain("QUIZ");
  });
  it("omaha-hi-lo: single (hi-only) answers are not a 10/10", async () => {
    const answers = hiLo.map((d) => ({ id: d.id, answer: d.steps[0].answer }));
    const r = await call({ $executeRaw: 0, "user.findUniqueOrThrow": { points: 120 } }, "/me/quiz", "POST", true, { game: "omaha-hi-lo", answers });
    expect(r.body).toEqual({ perfect: false, awarded: false, points: 120 });
  });
  it("an answer array longer than two → 400", async () => {
    const answers = hiLo.map((d) => ({ id: d.id, answer: ["none", "none", "none"] }));
    const r = await call({}, "/me/quiz", "POST", true, { game: "omaha-hi-lo", answers });
    expect(r.status).toBe(400);
  });
});

describe("GET /me/quizzes", () => {
  it("the games passed 10/10, from the user's QUIZ ledger entries, in game order", async () => {
    let where: unknown;
    const r = await call({
      "pointsEntry.findMany": (a: { where: unknown }) => {
        where = a.where;
        return [{ key: "quiz:razz:u1" }, { key: "quiz:u1" }, { key: "quiz:poker:u1" }];
      },
    }, "/me/quizzes");
    expect(r.status).toBe(200);
    expect(myQuizzesSchema.parse(r.body)).toEqual({ passed: ["holdem", "razz"] });
    expect(where).toEqual({ userId: "u1", reason: "QUIZ" });
  });
  it("none passed → []", async () => {
    expect((await call({ "pointsEntry.findMany": [] }, "/me/quizzes")).body).toEqual({ passed: [] });
  });
  it("needs sign-in", async () => {
    expect((await call({}, "/me/quizzes", "GET", false)).status).toBe(401);
  });
});

/** findUniqueOrThrow fixture answering `first` the first time and `then` after. */
function readBack(first: unknown, then: unknown) {
  let n = 0;
  return () => (n++ === 0 ? first : then);
}

describe("/me/profile", () => {
  const row = {
    nickname: null, nicknameChangedAt: null, name: "Ann", avatarUrl: null, image: "https://g/p.jpg", frameId: null, nickStyleId: null, badgeId: null,
    email: "a@b.c", createdAt: new Date("2026-11-01T10:00:00Z"),
  };

  it("GET returns the profile with the effective public name and picture", async () => {
    const r = await call({ "user.findUniqueOrThrow": row }, "/me/profile");
    expect(r.status).toBe(200);
    expect(myProfileSchema.parse(r.body)).toEqual({
      nickname: null, name: "Ann", image: "https://g/p.jpg", look: { frame: null, nick: null, badge: null }, hasCustomAvatar: false, email: "a@b.c",
      memberSince: "2026-11-01T10:00:00.000Z", nicknameChangeAvailableAt: null,
    });
  });

  it("PATCH sets the first nickname (free) and stamps nicknameChangedAt", async () => {
    let data: Record<string, unknown> | undefined;
    const r = await call({
      "user.findUniqueOrThrow": readBack(row, { ...row, nickname: "Иван Петров", nicknameChangedAt: new Date() }),
      "user.updateMany": (a: { data: Record<string, unknown> }) => { data = a.data; return { count: 1 }; },
    }, "/me/profile", "PATCH", true, { nickname: " Иван   Петров " });
    expect(r.status).toBe(200);
    expect(data?.nickname).toBe("Иван Петров");
    expect(data?.nicknameKey).toBe("иванпетров");
    expect(data?.nicknameChangedAt).toBeDefined();
    expect(r.body.nickname).toBe("Иван Петров");
  });

  it("PATCH that only changes case/separators works during the cooldown and does not restart it", async () => {
    let data: Record<string, unknown> | undefined;
    const changedAt = new Date();
    const r = await call({
      "user.findUniqueOrThrow": { ...row, nickname: "pokerfox", nicknameChangedAt: changedAt },
      "user.update": (a: { data: Record<string, unknown> }) => {
        data = a.data;
        return { ...row, nickname: "Poker.Fox", nicknameChangedAt: changedAt };
      },
      "user.updateMany": () => { throw new Error("must not run the guarded change"); },
    }, "/me/profile", "PATCH", true, { nickname: "Poker.Fox" });
    expect(r.status).toBe(200);
    expect(data).toEqual({ nickname: "Poker.Fox", nicknameKey: "pokerfox" });
    expect(data && "nicknameChangedAt" in data).toBe(false);
    expect(r.body.nickname).toBe("Poker.Fox");
    expect(r.body.nicknameChangeAvailableAt).not.toBeNull();
  });

  it("PATCH that sets a nickname recounts «Свой человек» in the same transaction, after locking the user", async () => {
    rc.recount.mockClear();
    const order: string[] = [];
    await call({
      $queryRaw: (sql: string) => { if (sql.includes("FOR UPDATE")) order.push("lock"); return []; },
      "user.findUniqueOrThrow": row,
      "user.updateMany": () => { order.push("update"); return { count: 1 }; },
    }, "/me/profile", "PATCH", true, { nickname: "pokerfox" });
    expect(order).toEqual(["lock", "update"]);
    expect(rc.recount).toHaveBeenCalledWith(expect.anything(), "insider", "u1");
    rc.recount.mockClear();
    await call({ "user.findUniqueOrThrow": row, "user.updateMany": () => ({ count: 0 }) }, "/me/profile", "PATCH", true, { nickname: "pokerfox" });
    expect(rc.recount).not.toHaveBeenCalled(); // lost the race: nothing changed
  });

  it("PATCH with the same nickname changes nothing and does not restart the cooldown", async () => {
    let updated = false;
    const r = await call({
      "user.findUniqueOrThrow": { ...row, nickname: "pokerfox", nicknameChangedAt: new Date() },
      "user.updateMany": () => { updated = true; return { count: 1 }; },
    }, "/me/profile", "PATCH", true, { nickname: "pokerfox" });
    expect(r.status).toBe(200);
    expect(updated).toBe(false);
  });

  it("PATCH rejects a bad nickname with its reason", async () => {
    const r = await call({ "user.findUniqueOrThrow": row }, "/me/profile", "PATCH", true, { nickname: "7up" });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("must_start_with_letter");
  });

  it("PATCH inside the 30 days -> 429 with the date it opens", async () => {
    const r = await call({ "user.findUniqueOrThrow": { ...row, nickname: "old_one", nicknameChangedAt: new Date() } },
      "/me/profile", "PATCH", true, { nickname: "New One" });
    expect(r.status).toBe(429);
    expect(r.body.error).toBe("nickname_cooldown");
  });

  it("PATCH with a taken nickname -> 409 nickname_taken", async () => {
    const r = await call({
      "user.findUniqueOrThrow": row,
      "user.updateMany": () => { throw new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "7" }); },
    }, "/me/profile", "PATCH", true, { nickname: "pokerfox" });
    expect(r.status).toBe(409);
    expect(r.body.error).toBe("nickname_taken");
  });

  it("PATCH lost the race (nothing updated) -> 429 nickname_cooldown", async () => {
    const r = await call({
      "user.findUniqueOrThrow": row,
      "user.updateMany": () => ({ count: 0 }),
    }, "/me/profile", "PATCH", true, { nickname: "pokerfox" });
    expect(r.status).toBe(429);
    expect(r.body.error).toBe("nickname_cooldown");
  });

  it("PATCH by a banned user -> 403 banned", async () => {
    const r = await call({
      "user.upsert": { id: "u1", role: "USER", bannedAt: new Date() },
      "user.findUniqueOrThrow": row,
    }, "/me/profile", "PATCH", true, { nickname: "pokerfox" });
    expect(r.status).toBe(403);
    expect(r.body.error).toBe("banned");
  });

  it("needs a token", async () => {
    expect((await call({}, "/me/profile", "GET", false)).status).toBe(401);
  });
});

async function upload(spec: FakeSpec, body: Buffer, type = "image/webp", bannedAt: Date | null = null) {
  resetUserCache();
  h.db = fakePrisma({ "user.upsert": { id: "u1", role: "USER", bannedAt }, "user.findUnique": { avatarUrl: null }, $queryRaw: [], ...spec });
  const res = await fetch(base + "/me/avatar", { method: "PUT", headers: { authorization: `Bearer ${token}`, "content-type": type }, body });
  return { status: res.status, body: await res.json() };
}
// real images (sharp decodes and re-encodes every upload)
const img = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: { r: 200, g: 40, b: 40 } } });
let WEBP: Buffer;
let BOMB: Buffer;
let GPS_JPEG: Buffer;
beforeAll(async () => {
  WEBP = await img(64, 64).webp().toBuffer();
  BOMB = await img(4200, 4200).png({ compressionLevel: 9 }).toBuffer(); // 17.6 Mpx, a few KB on the wire
  GPS_JPEG = await img(800, 400).jpeg()
    .withMetadata({ orientation: 6, exif: { IFD0: { Copyright: "secret", Make: "Phone" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "55/1 45/1 0/1" } } })
    .toBuffer();
});
const avatarRow = { nickname: null, nicknameChangedAt: null, name: "Ann", avatarUrl: null, image: null, frameId: null, nickStyleId: null, badgeId: null, email: "a@b.c", createdAt: new Date("2026-11-01T10:00:00Z") };

describe("/me/avatar", () => {
  it("PUT stores the image under avatars/<userId>/ and returns the profile", async () => {
    s3.on = true; s3.uploads = []; rc.recount.mockClear();
    let saved: unknown;
    const r = await upload({ "user.update": (a: { data: { avatarUrl: string } }) => { saved = a.data.avatarUrl; return { ...avatarRow, avatarUrl: a.data.avatarUrl }; } }, WEBP);
    expect(r.status).toBe(200);
    expect(s3.uploads[0].key).toMatch(/^avatars\/u1\/[0-9a-f-]{36}\.webp$/);
    expect(s3.uploads[0].type).toBe("image/webp");
    expect(saved).toBe(`https://cdn.test/${s3.uploads[0].key}`);
    expect(r.body.hasCustomAvatar).toBe(true);
    expect(rc.recount).toHaveBeenCalledWith(expect.anything(), "insider", "u1");
  });
  it("PUT by a banned user -> 403 banned", async () => {
    s3.on = true;
    const r = await upload({}, WEBP, "image/webp", new Date());
    expect(r.status).toBe(403);
    expect(r.body.error).toBe("banned");
  });
  it("PUT rejects a non-image even if Content-Type says webp", async () => {
    s3.on = true;
    const r = await upload({}, Buffer.from("<svg/>"));
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("bad_image");
  });
  it("PUT re-encodes the upload: a 512² WebP, center-cropped, EXIF/GPS stripped", async () => {
    s3.on = true; s3.uploads = []; s3.bodies = [];
    avatarLimiter.reset();
    const r = await upload({ "user.update": { ...avatarRow, avatarUrl: "x" } }, GPS_JPEG, "image/jpeg");
    expect(r.status).toBe(200);
    expect(s3.uploads[0].key).toMatch(/^avatars\/u1\/[0-9a-f-]{36}\.webp$/);
    expect(s3.uploads[0].type).toBe("image/webp");
    const meta = await sharp(s3.bodies[0]).metadata();
    expect(meta).toMatchObject({ format: "webp", width: 512, height: 512 });
    expect(meta.exif).toBeUndefined();
    expect(meta.icc).toBeUndefined();
    expect(meta.orientation).toBeUndefined();
  });
  it("PUT a decompression bomb (over 4096² pixels) -> 400 image_too_large, nothing uploaded", async () => {
    s3.on = true; s3.uploads = [];
    avatarLimiter.reset();
    expect(BOMB.length).toBeLessThan(1024 * 1024);
    const r = await upload({}, BOMB, "image/png");
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("image_too_large");
    expect(s3.uploads).toEqual([]);
  });
  it("PUT a truncated image with valid magic bytes -> 400 bad_image", async () => {
    s3.on = true; s3.uploads = [];
    avatarLimiter.reset();
    const r = await upload({}, Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 "), Buffer.alloc(64)]));
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("bad_image");
    expect(s3.uploads).toEqual([]);
  });
  it("PUT reads the replaced avatar inside the transaction, after the user row is locked", async () => {
    s3.on = true; s3.uploads = []; s3.deleted = [];
    avatarLimiter.reset();
    const order: string[] = [];
    let current = "https://cdn.test/avatars/u1/stale.webp";
    await upload({
      $queryRaw: (sql: string) => { if (sql.includes("FOR UPDATE")) { order.push("lock"); current = "https://cdn.test/avatars/u1/raced.webp"; } return []; },
      "user.findUnique": () => { order.push("read"); return { avatarUrl: current }; },
      "user.update": { ...avatarRow, avatarUrl: "x" },
    }, WEBP);
    await new Promise((r) => setTimeout(r, 0));
    expect(order.slice(order.indexOf("lock"))).toContain("read");
    expect(s3.deleted).toEqual(["avatars/u1/raced.webp"]);
  });
  it("PUT over 1 MB -> 413", async () => {
    s3.on = true;
    const r = await upload({}, Buffer.concat([WEBP, Buffer.alloc(1024 * 1024)]));
    expect(r.status).toBe(413);
  });
  it("PUT without S3 -> 503", async () => {
    s3.on = false;
    const r = await upload({}, WEBP);
    expect(r.status).toBe(503);
  });
  it("DELETE goes back to the Google picture", async () => {
    let data: unknown;
    const r = await call({ "user.update": (a: { data: unknown }) => { data = a.data; return { ...avatarRow, image: "https://g/p.jpg" }; } }, "/me/avatar", "DELETE");
    expect(r.status).toBe(200);
    expect(data).toEqual({ avatarUrl: null });
    expect(r.body).toMatchObject({ hasCustomAvatar: false, image: "https://g/p.jpg" });
  });
  it("PUT deletes the previous own avatar, never someone else's file", async () => {
    s3.on = true; s3.uploads = []; s3.deleted = [];
    avatarLimiter.reset();
    const prev = (avatarUrl: string) => ({ "user.findUnique": { avatarUrl }, "user.update": { ...avatarRow, avatarUrl: "x" } });
    await upload(prev("https://cdn.test/avatars/u1/old.webp"), WEBP);
    await new Promise((r) => setTimeout(r, 0));
    expect(s3.deleted).toEqual(["avatars/u1/old.webp"]);
    await upload(prev("https://cdn.test/avatars/u2/other.webp"), WEBP);
    await upload(prev("https://lh3.googleusercontent.com/a.jpg"), WEBP);
    await new Promise((r) => setTimeout(r, 0));
    expect(s3.deleted).toEqual(["avatars/u1/old.webp"]);
  });
  it("PUT: the profile write fails after the upload -> the new file is deleted, the old one kept", async () => {
    s3.on = true; s3.uploads = []; s3.deleted = [];
    avatarLimiter.reset();
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await upload({ "user.findUnique": { avatarUrl: "https://cdn.test/avatars/u1/old.webp" }, "user.update": () => { throw new Error("db down"); } }, WEBP);
    err.mockRestore();
    expect(r.status).toBe(500);
    await new Promise((res) => setTimeout(res, 0));
    expect(s3.deleted).toEqual([s3.uploads[0].key]);
  });
  it("PUT: images that fail to decode count toward the limit too (each one costs a decode)", async () => {
    s3.on = true; s3.uploads = [];
    avatarLimiter.reset();
    for (let i = 0; i < 10; i++) expect((await upload({}, BOMB, "image/png")).body.error).toBe("image_too_large");
    const r = await upload({ "user.update": { ...avatarRow, avatarUrl: "x" } }, WEBP);
    expect(r.status).toBe(429);
    expect(s3.uploads).toEqual([]);
    avatarLimiter.reset();
  });
  it("PUT: the 11th change within an hour -> 429", async () => {
    s3.on = true;
    avatarLimiter.reset();
    for (let i = 0; i < 10; i++) expect((await upload({ "user.update": { ...avatarRow, avatarUrl: "x" } }, WEBP)).status).toBe(200);
    const r = await upload({}, WEBP);
    expect(r.status).toBe(429);
    avatarLimiter.reset();
  });
});
