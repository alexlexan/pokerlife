// api/src/routes/me-accounts.test.ts — the «Аккаунты» card: GET /me/accounts, link/unlink Telegram and X.
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";
import { createHash, createHmac } from "crypto";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));
const rc = vi.hoisted(() => ({ recount: vi.fn() }));
vi.mock("../lib/achievements/recount", () => rc);

import meAccountsRouter, { setXFetch } from "./me-accounts";
import { requireAuth } from "../middleware/auth";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { resetUserCache } from "../lib/users";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";
import { accountsSchema } from "../contracts/accounts";
import { Prisma } from "../generated/prisma/client";

const SECRET = "me-accounts-test-secret";
const BOT = "123456:accounts-test-bot";
process.env.API_JWT_SECRET = SECRET;
const opts = { issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE, expiresIn: "1h" } as const;
const googleToken = jwt.sign({ sub: "g-acc", email: "a@b.c", name: "Ann", provider: "google" }, SECRET, opts);
const telegramToken = jwt.sign({ sub: "777000", name: "Ann Lee", provider: "telegram", username: "annlee" }, SECRET, opts);

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/me", requireAuth, meAccountsRouter); // in the app it sits behind me.ts's requireAuth
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));
beforeEach(() => { process.env.TELEGRAM_BOT_TOKEN = BOT; });
afterEach(() => {
  delete process.env.TELEGRAM_BOT_TOKEN;
  setXFetch(null);
});

/** The signed-in user's account columns. */
const me = (o: Record<string, unknown> = {}) => ({
  id: "u1", googleId: "g-acc", email: "a@b.c", name: "Ann", telegramId: null, telegramUsername: null, xId: null, xUsername: null, ...o,
});

async function call(spec: FakeSpec, path: string, method = "GET", body?: unknown, token = googleToken) {
  resetUserCache();
  // googleId/name/image: resolveUser's Telegram branch reads them (a Google user with Telegram linked)
  h.db = fakePrisma({ "user.upsert": { id: "u1", role: "USER", bannedAt: null, googleId: "g-acc", name: "Ann", image: null }, $queryRaw: [], ...spec });
  const res = await fetch(base + path, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const parse = (body: unknown) => {
  const parsed = accountsSchema.parse(body);
  expect(parsed).toEqual(body);
  return parsed;
};

function widget(o: Record<string, string | number> = {}) {
  const fields: Record<string, string | number> = { id: 777000, first_name: "Ann", username: "annlee", auth_date: Math.floor(Date.now() / 1000) - 5, ...o };
  const check = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join("\n");
  const secret = createHash("sha256").update(BOT).digest();
  return { ...fields, hash: createHmac("sha256", secret).update(check).digest("hex") };
}

/** The holder of a Telegram id as POST /me/accounts/telegram reads it: by default an empty Telegram-only account. */
const holder = (o: Record<string, unknown> = {}, counts: Record<string, number> = {}) => ({
  id: "u2", googleId: null, nickname: null, playerId: null, role: "USER", bannedAt: null,
  _count: { likes: 0, subscriptions: 0, comments: 0, reports: 0, feedback: 0, stakes: 0, referrals: 0, pointsEntries: 0, ...counts },
  ...o,
});

const dup = () => { throw new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "7" }); };

describe("GET /me/accounts", () => {
  it("a Google user without links", async () => {
    const r = await call({ "user.findUniqueOrThrow": me() }, "/me/accounts");
    expect(r.status).toBe(200);
    expect(parse(r.body)).toEqual({ google: { email: "a@b.c" }, telegram: null, x: null });
  });

  it("everything linked", async () => {
    const r = await call({ "user.findUniqueOrThrow": me({ telegramId: "777000", telegramUsername: "annlee", xId: "42", xUsername: "ann_x" }) }, "/me/accounts");
    expect(parse(r.body)).toEqual({ google: { email: "a@b.c" }, telegram: { username: "annlee", name: "Ann" }, x: { username: "ann_x" } });
  });

  it("a Telegram-only user: no Google", async () => {
    const r = await call(
      { "user.findUniqueOrThrow": me({ googleId: null, email: null, name: "Ann Lee", telegramId: "777000", telegramUsername: null }) },
      "/me/accounts", "GET", undefined, telegramToken,
    );
    expect(parse(r.body)).toEqual({ google: null, telegram: { username: null, name: "Ann Lee" }, x: null });
  });

  it("no token → 401", async () => {
    const res = await fetch(`${base}/me/accounts`);
    expect(res.status).toBe(401);
  });
});

describe("POST /me/accounts/telegram", () => {
  it("links a free Telegram account", async () => {
    const update = vi.fn((_a: unknown) => me({ telegramId: "777000", telegramUsername: "annlee" }));
    const r = await call({ "user.findUnique": null, "user.update": update }, "/me/accounts/telegram", "POST", widget());
    expect(r.status).toBe(200);
    expect(parse(r.body)).toEqual({ google: { email: "a@b.c" }, telegram: { username: "annlee", name: "Ann" }, x: null });
    expect(update.mock.calls[0][0]).toMatchObject({ where: { id: "u1" }, data: { telegramId: "777000", telegramUsername: "annlee" } });
  });

  it("linking recounts «Свой человек» in the link's transaction; already mine doesn't", async () => {
    rc.recount.mockClear();
    await call({ "user.findUnique": null, "user.update": me({ telegramId: "777000", telegramUsername: "annlee" }) }, "/me/accounts/telegram", "POST", widget());
    expect(rc.recount).toHaveBeenCalledWith(expect.anything(), "insider", "u1");
    rc.recount.mockClear();
    await call(
      { "user.findUnique": holder({ id: "u1", googleId: "g-acc" }), "user.findUniqueOrThrow": me({ telegramId: "777000", telegramUsername: "annlee" }) },
      "/me/accounts/telegram", "POST", widget(),
    );
    expect(rc.recount).not.toHaveBeenCalled();
  });

  it("locks my row FOR UPDATE before the takeover delete, the update and the recount", async () => {
    const ops: string[] = [];
    rc.recount.mockImplementationOnce(() => { ops.push("recount"); });
    const r = await call({
      "user.findUnique": holder(),
      $queryRaw: (sql: string, values: unknown[]) => { ops.push(`${sql.includes("FOR UPDATE") ? "lock" : sql} ${JSON.stringify(values)}`); return []; },
      "user.delete": () => { ops.push("delete"); return { id: "u2" }; },
      "user.update": () => { ops.push("update"); return me({ telegramId: "777000", telegramUsername: "annlee" }); },
    }, "/me/accounts/telegram", "POST", widget());
    expect(r.status).toBe(200);
    expect(ops).toEqual(['lock [["u1"]]', "delete", "update", "recount"]);
  });

  it("already mine → the DTO, nothing written", async () => {
    const r = await call(
      { "user.findUnique": holder({ id: "u1", googleId: "g-acc" }), "user.findUniqueOrThrow": me({ telegramId: "777000", telegramUsername: "annlee" }) },
      "/me/accounts/telegram", "POST", widget(),
    );
    expect(r.status).toBe(200);
    expect(r.body.telegram).toEqual({ username: "annlee", name: "Ann" });
  });

  it("an empty Telegram-only account holding it is taken over: deleted, Telegram moves to me", async () => {
    const ops: string[] = [];
    const del = vi.fn((_a: unknown) => { ops.push("delete"); return { id: "u2" }; });
    const update = vi.fn((_a: unknown) => { ops.push("update"); return me({ telegramId: "777000", telegramUsername: "annlee" }); });
    const r = await call({ "user.findUnique": holder(), "user.delete": del, "user.update": update }, "/me/accounts/telegram", "POST", widget());
    expect(r.status).toBe(200);
    expect(parse(r.body).telegram).toEqual({ username: "annlee", name: "Ann" });
    expect(del.mock.calls[0][0]).toMatchObject({ where: { id: "u2" } });
    expect(update.mock.calls[0][0]).toMatchObject({ where: { id: "u1" }, data: { telegramId: "777000", telegramUsername: "annlee" } });
    expect(ops).toEqual(["delete", "update"]); // the unique telegramId is freed first
  });

  it("the holder counts only non-SIGNUP points entries", async () => {
    const r = await call({ "user.findUnique": (a: { select: { _count: { select: { pointsEntries: unknown } } } }) => {
      expect(a.select._count.select.pointsEntries).toEqual({ where: { reason: { not: "SIGNUP" } } });
      return holder();
    }, "user.delete": { id: "u2" }, "user.update": me({ telegramId: "777000" }) }, "/me/accounts/telegram", "POST", widget());
    expect(r.status).toBe(200);
  });

  it.each([
    ["a comment", {}, { comments: 1 }],
    ["a check-in", {}, { pointsEntries: 1 }],
    ["a prediction", {}, { stakes: 1 }],
    ["a subscription", {}, { subscriptions: 1 }],
    ["a like", {}, { likes: 1 }],
    ["a report", {}, { reports: 1 }],
    ["feedback", {}, { feedback: 1 }],
    ["an invited friend", {}, { referrals: 1 }],
    ["a nickname", { nickname: "fox" }, {}],
    ["Google", { googleId: "g-2" }, {}],
    ["a player link", { playerId: "pl1" }, {}],
    ["a ban", { bannedAt: new Date() }, {}],
    ["a moderator role", { role: "ADMIN" }, {}],
  ])("another user's Telegram with %s → 409 account_taken, nothing written", async (_what, o, counts) => {
    const writes = vi.fn();
    const r = await call({ "user.findUnique": holder(o, counts), "user.delete": writes, "user.update": writes }, "/me/accounts/telegram", "POST", widget());
    expect(r.status).toBe(409);
    expect(r.body.error).toBe("account_taken");
    expect(writes).not.toHaveBeenCalled();
  });

  it("a race on the unique index → 409 account_taken", async () => {
    const r = await call({ "user.findUnique": null, "user.update": dup }, "/me/accounts/telegram", "POST", widget());
    expect(r.status).toBe(409);
    expect(r.body.error).toBe("account_taken");
  });

  it("widget data older than 10 minutes → 401 invalid_telegram (sign-in accepts 24 h)", async () => {
    const r = await call({}, "/me/accounts/telegram", "POST", widget({ auth_date: Math.floor(Date.now() / 1000) - 11 * 60 }));
    expect(r.status).toBe(401);
    expect(r.body.error).toBe("invalid_telegram");
  });

  it("bad data → 401 invalid_telegram; a bad body → 400; no bot → 503 telegram_off", async () => {
    expect((await call({}, "/me/accounts/telegram", "POST", { ...widget(), username: "evil" })).body.error).toBe("invalid_telegram");
    const bad = await call({}, "/me/accounts/telegram", "POST", { id: "x" });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toBe("invalid_body");
    delete process.env.TELEGRAM_BOT_TOKEN;
    const off = await call({}, "/me/accounts/telegram", "POST", widget());
    expect(off.status).toBe(503);
    expect(off.body.error).toBe("telegram_off");
  });

  it("banned users may still link", async () => {
    const r = await call({
      "user.upsert": { id: "u1", role: "USER", bannedAt: new Date(), googleId: "g-acc", name: "Ann", image: null },
      "user.findUnique": null,
      "user.update": me({ telegramId: "777000", telegramUsername: "annlee" }),
    }, "/me/accounts/telegram", "POST", widget());
    expect(r.status).toBe(200);
  });
});

describe("DELETE /me/accounts/telegram", () => {
  it("a Google user unlinks Telegram", async () => {
    const update = vi.fn((_a: unknown) => me());
    const r = await call({ "user.findUniqueOrThrow": me({ telegramId: "777000" }), "user.update": update }, "/me/accounts/telegram", "DELETE");
    expect(r.status).toBe(200);
    expect(parse(r.body).telegram).toBeNull();
    expect(update.mock.calls[0][0]).toMatchObject({ where: { id: "u1" }, data: { telegramId: null, telegramUsername: null } });
  });

  it("Telegram is the only sign-in → 400 last_login", async () => {
    const r = await call(
      { "user.findUniqueOrThrow": me({ googleId: null, email: null, telegramId: "777000" }) },
      "/me/accounts/telegram", "DELETE", undefined, telegramToken,
    );
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("last_login");
  });

  it("signed in with Telegram right now → 400 current_login (the session would turn into a new account)", async () => {
    const r = await call({ "user.findUniqueOrThrow": me({ telegramId: "777000" }) }, "/me/accounts/telegram", "DELETE", undefined, telegramToken);
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("current_login");
  });

  it("after unlinking, a Telegram session makes a new empty account — which linking again takes over", async () => {
    const unlink = await call({ "user.findUniqueOrThrow": me({ telegramId: "777000" }), "user.update": me() }, "/me/accounts/telegram", "DELETE");
    expect(unlink.status).toBe(200);

    const upsert = vi.fn((_a: unknown) => ({ id: "u3", role: "USER", bannedAt: null, googleId: null, name: "Ann Lee", image: null }));
    const tgOnly = me({ id: "u3", googleId: null, email: null, name: "Ann Lee", telegramId: "777000", telegramUsername: "annlee" });
    const fresh = await call({ "user.upsert": upsert, "user.findUniqueOrThrow": tgOnly }, "/me/accounts", "GET", undefined, telegramToken);
    expect(upsert.mock.calls[0][0]).toMatchObject({ where: { telegramId: "777000" }, create: { telegramId: "777000" } });
    expect(fresh.body).toEqual({ google: null, telegram: { username: "annlee", name: "Ann Lee" }, x: null });

    const del = vi.fn((_a: unknown) => ({ id: "u3" }));
    const relink = await call(
      { "user.findUnique": holder({ id: "u3" }), "user.delete": del, "user.update": me({ telegramId: "777000", telegramUsername: "annlee" }) },
      "/me/accounts/telegram", "POST", widget(),
    );
    expect(relink.status).toBe(200);
    expect(del.mock.calls[0][0]).toMatchObject({ where: { id: "u3" } });
  });

  it("nothing linked → the DTO as is", async () => {
    const r = await call({ "user.findUniqueOrThrow": me() }, "/me/accounts/telegram", "DELETE");
    expect(r.status).toBe(200);
    expect(r.body.telegram).toBeNull();
  });
});

describe("POST /me/accounts/x", () => {
  const xOk = (data: unknown = { id: "42", username: "ann_x", name: "Ann" }, status = 200) => {
    const f = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response(JSON.stringify({ data }), { status }));
    setXFetch(f as unknown as typeof fetch);
    return f;
  };

  it("reads /2/users/me with the token and links the account", async () => {
    const f = xOk();
    const update = vi.fn((_a: unknown) => me({ xId: "42", xUsername: "ann_x" }));
    const r = await call({ "user.findUnique": null, "user.update": update }, "/me/accounts/x", "POST", { accessToken: "tok" });
    expect(r.status).toBe(200);
    expect(parse(r.body).x).toEqual({ username: "ann_x" });
    expect(String(f.mock.calls[0][0])).toBe("https://api.x.com/2/users/me");
    expect((f.mock.calls[0][1]?.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect(update.mock.calls[0][0]).toMatchObject({ where: { id: "u1" }, data: { xId: "42", xUsername: "ann_x" } });
  });

  it("already mine → refreshes the username", async () => {
    xOk({ id: "42", username: "ann_new" });
    const update = vi.fn((_a: unknown) => me({ xId: "42", xUsername: "ann_new" }));
    const r = await call({ "user.findUnique": { id: "u1" }, "user.update": update }, "/me/accounts/x", "POST", { accessToken: "tok" });
    expect(r.status).toBe(200);
    expect(r.body.x).toEqual({ username: "ann_new" });
  });

  it("X answers an error, garbage or fails → 502 x_failed", async () => {
    xOk({ id: "42", username: "a" }, 401);
    expect((await call({}, "/me/accounts/x", "POST", { accessToken: "tok" })).body.error).toBe("x_failed");
    xOk({ id: "42" });
    const r = await call({}, "/me/accounts/x", "POST", { accessToken: "tok" });
    expect(r.status).toBe(502);
    expect(r.body.error).toBe("x_failed");
    setXFetch((async () => { throw new Error("timeout"); }) as unknown as typeof fetch);
    expect((await call({}, "/me/accounts/x", "POST", { accessToken: "tok" })).status).toBe(502);
  });

  it("another user's X → 409; a race → 409", async () => {
    xOk();
    expect((await call({ "user.findUnique": { id: "u2" } }, "/me/accounts/x", "POST", { accessToken: "tok" })).body.error).toBe("account_taken");
    xOk();
    const r = await call({ "user.findUnique": null, "user.update": dup }, "/me/accounts/x", "POST", { accessToken: "tok" });
    expect(r.status).toBe(409);
    expect(r.body.error).toBe("account_taken");
  });

  it("no accessToken → 400", async () => {
    const r = await call({}, "/me/accounts/x", "POST", {});
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("invalid_body");
  });
});

describe("DELETE /me/accounts/x", () => {
  it("unlinks X", async () => {
    const update = vi.fn((_a: unknown) => me());
    const r = await call({ "user.update": update }, "/me/accounts/x", "DELETE");
    expect(r.status).toBe(200);
    expect(parse(r.body).x).toBeNull();
    expect(update.mock.calls[0][0]).toMatchObject({ where: { id: "u1" }, data: { xId: null, xUsername: null } });
  });
});
