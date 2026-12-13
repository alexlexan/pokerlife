// api/src/routes/auth.test.ts — POST /auth/telegram (NextAuth's Telegram provider calls it from the web server).
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import { createHash, createHmac } from "crypto";

import authRouter, { telegramAuthLimiter } from "./auth";
import { errorHandler } from "../middleware/errorHandler";
import { telegramAuthSchema } from "../contracts/accounts";

const BOT = "123456:auth-test-bot";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/auth", authRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));
beforeEach(() => {
  process.env.TELEGRAM_BOT_TOKEN = BOT;
  telegramAuthLimiter.reset();
});
afterEach(() => {
  delete process.env.TELEGRAM_BOT_TOKEN;
});

function sign(fields: Record<string, string | number>, bot = BOT) {
  const strs = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, String(v)]));
  const check = Object.keys(strs).sort().map((k) => `${k}=${strs[k]}`).join("\n");
  const secret = createHash("sha256").update(bot).digest();
  return { ...fields, hash: createHmac("sha256", secret).update(check).digest("hex") };
}
const widget = (o: Record<string, string | number> = {}) =>
  sign({ id: 777000, first_name: "Ann", last_name: "Lee", username: "annlee", photo_url: "https://t.me/i/a.jpg", auth_date: Math.floor(Date.now() / 1000) - 10, ...o });

async function post(body: unknown, headers: Record<string, string> = {}) {
  const res = await fetch(`${base}/auth/telegram`, {
    method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

describe("POST /auth/telegram", () => {
  it("valid widget data → the Telegram user (numbers accepted as sent by the widget)", async () => {
    const r = await post(widget());
    expect(r.status).toBe(200);
    expect(telegramAuthSchema.parse(r.body)).toEqual(r.body);
    expect(r.body).toEqual({ id: "777000", name: "Ann Lee", username: "annlee", photoUrl: "https://t.me/i/a.jpg" });
  });

  it("first name only, no username or photo", async () => {
    const r = await post(sign({ id: "5", first_name: " Bo ", auth_date: Math.floor(Date.now() / 1000) }));
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ id: "5", name: "Bo", username: null, photoUrl: null });
  });

  it("no bot token → 503 telegram_off", async () => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    const r = await post(widget());
    expect(r.status).toBe(503);
    expect(r.body.error).toBe("telegram_off");
  });

  it("a bad body → 400", async () => {
    const r = await post({ id: "x", hash: "nope" });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("invalid_body");
  });

  it("a wrong hash or stale data → 401 invalid_telegram", async () => {
    expect((await post({ ...widget(), username: "evil" })).body).toMatchObject({ error: "invalid_telegram" });
    const stale = await post(widget({ auth_date: Math.floor(Date.now() / 1000) - 2 * 86_400 }));
    expect(stale.status).toBe(401);
    expect(stale.body.error).toBe("invalid_telegram");
  });

  it("too many failed checks from one IP → 429; another IP is not affected", async () => {
    const bad = { ...widget(), username: "evil" };
    // generous: visitors without X-Real-IP share one bucket, and the HMAC can't be brute-forced anyway
    for (let i = 0; i < 200; i++) expect((await post(bad, { "x-real-ip": "1.1.1.1" })).status).toBe(401);
    const blocked = await post(bad, { "x-real-ip": "1.1.1.1" });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toBe("rate_limited");
    expect((await post({ id: "x" }, { "x-real-ip": "1.1.1.1" })).status).toBe(429);
    expect((await post(bad, { "x-real-ip": "2.2.2.2" })).status).toBe(401);
  });

  it("a valid signature is never blocked, even from an IP over the limit", async () => {
    for (let i = 0; i < 200; i++) telegramAuthLimiter.hit("4.4.4.4");
    const r = await post(widget(), { "x-real-ip": "4.4.4.4" });
    expect(r.status).toBe(200);
    expect(r.body.id).toBe("777000");
  });

  it("successful sign-ins do not count towards the limit", async () => {
    for (let i = 0; i < 25; i++) expect((await post(widget(), { "x-real-ip": "3.3.3.3" })).status).toBe(200);
  });
});

async function getConfig() {
  const res = await fetch(`${base}/auth/telegram/config`);
  return { status: res.status, body: await res.json() };
}

describe("GET /auth/telegram/config", () => {
  it("the numeric bot id (the token's part before ':'), never the secret", async () => {
    const r = await getConfig();
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ botId: "123456" });
    expect(JSON.stringify(r.body)).not.toContain("auth-test-bot");
  });

  it("no token, or a malformed one → botId null", async () => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    expect((await getConfig()).body).toEqual({ botId: null });
    process.env.TELEGRAM_BOT_TOKEN = "not-a-token";
    expect((await getConfig()).body).toEqual({ botId: null });
  });
});
