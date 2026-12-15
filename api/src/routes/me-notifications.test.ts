// The «Уведомления» card: GET /notifications/config, GET/PATCH /me/notifications, /me/push-subscriptions, POST /me/notifications/test.
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));

import meNotificationsRouter, { testLimiter } from "./me-notifications";
import notificationsRouter from "./notifications";
import { requireAuth } from "../middleware/auth";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { resetUserCache } from "../lib/users";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";
import { myNotificationsSchema, notificationsConfigSchema, notificationTestSchema, pushDevicesSchema } from "../contracts/notifications";
import { resetBotUsername, setTelegramFetch } from "../lib/notify/telegram";
import { pushEndpointAllowed, setPushSender } from "../lib/notify/push";

const SECRET = "me-notifications-test-secret";
process.env.API_JWT_SECRET = SECRET;
const token = jwt.sign({ sub: "g-n", email: "a@b.c", name: "Ann", provider: "google" }, SECRET, {
  issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE, expiresIn: "1h",
});

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/notifications", notificationsRouter);
  app.use("/me", requireAuth, meNotificationsRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

const tgReplies: string[] = [];
beforeEach(() => {
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "1:x");
  vi.stubEnv("VAPID_PUBLIC_KEY", "BPub");
  vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
  vi.stubEnv("VAPID_SUBJECT", "mailto:a@b.c");
  vi.stubEnv("FRONTEND_URL", "https://poker-loop.com");
  testLimiter.reset();
  resetBotUsername();
  tgReplies.length = 0;
  setTelegramFetch((async (url: string) => {
    tgReplies.push(url);
    if (url.endsWith("/getMe")) return new Response(JSON.stringify({ ok: true, result: { username: "PokerLoopBot" } }));
    return new Response(JSON.stringify({ ok: true }));
  }) as unknown as typeof fetch);
  setPushSender({ sendNotification: async () => ({}) });
});
afterEach(() => {
  vi.unstubAllEnvs();
  setTelegramFetch(null);
  setPushSender(null);
});

async function call(spec: FakeSpec, path: string, method = "GET", body?: unknown, auth = true) {
  resetUserCache();
  h.db = fakePrisma({ "user.upsert": { id: "u1", role: "USER", bannedAt: null }, ...spec });
  const res = await fetch(base + path, {
    method,
    headers: { ...(auth ? { authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const exact = <T>(schema: { parse: (v: unknown) => T }, body: unknown): T => {
  const parsed = schema.parse(body);
  expect(parsed).toEqual(body);
  return parsed;
};

const settingsRow = (o: Record<string, unknown> = {}) => ({
  telegram: true, push: true, streams: true, news: true, bigResults: true, quietFrom: 0, quietTo: 540, timezone: "Europe/Moscow",
  telegramBlockedAt: null, ...o,
});
const meRow = (o: Record<string, unknown> = {}) => ({ telegramId: "777", locale: "ru", notificationSettings: null, _count: { pushSubscriptions: 2 }, ...o });
const live = (o: Record<string, unknown> = {}) => ({ platform: "TWITCH", isLive: false, lastChecked: null, viewerCount: null, lastLiveAt: null, ...o });
const player = (id: string, streams: unknown[] = []) => ({ id, slug: id, nameEn: id.toUpperCase(), nameRu: null, photoUrl: null, totalLive: null, totalEarnings: null, streams });
const sub = (id: string, o: Record<string, unknown>) => ({
  id, notify: true, createdAt: new Date(`2026-12-0${id.slice(-1)}T00:00:00Z`), player: null, stream: null, mediaSource: null, ...o,
});

/** Fixtures of a full GET /me/notifications. */
const getSpec = (me = meRow()): FakeSpec => ({
  "user.findUniqueOrThrow": me,
  "subscription.findMany": [
    sub("s1", { player: player("p1", [live({ lastLiveAt: new Date("2026-12-10T10:00:00Z") })]) }),
    sub("s2", { player: player("p2") }),
    sub("s3", { stream: { id: "st1", slug: "twitch-x", channelName: "X", avatarUrl: null, active: true, ...live(), player: null } }),
    sub("s4", { mediaSource: { id: "m1", slug: "m1", name: "Media", avatarUrl: null, tgChannel: "media", xHandle: null } }),
  ],
  "post.groupBy": (args: any) => (args.by[0] === "playerId" ? [{ playerId: "p2", _max: { createdAt: new Date("2026-12-11T00:00:00Z") } }] : []),
});

describe("GET /notifications/config", () => {
  it("the VAPID public key, Telegram on and the bot's username (getMe, cached)", async () => {
    const r = await call({}, "/notifications/config", "GET", undefined, false);
    expect(exact(notificationsConfigSchema, r.body)).toEqual({ vapidPublicKey: "BPub", telegram: true, telegramBot: "PokerLoopBot" });
    await call({}, "/notifications/config", "GET", undefined, false);
    expect(tgReplies.filter((u) => u.endsWith("/getMe"))).toHaveLength(1);
  });
  it("nothing configured: nulls and false", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    vi.stubEnv("VAPID_PRIVATE_KEY", "");
    const r = await call({}, "/notifications/config", "GET", undefined, false);
    expect(exact(notificationsConfigSchema, r.body)).toEqual({ vapidPublicKey: null, telegram: false, telegramBot: null });
  });
});

describe("GET /me/notifications", () => {
  it("defaults without a settings row; streams = channels + players with a channel; news = players + media", async () => {
    const r = await call(getSpec(), "/me/notifications");
    expect(r.status).toBe(200);
    const b = exact(myNotificationsSchema, r.body);
    expect(b.settings).toEqual({
      telegram: true, push: true, streams: true, news: true, bigResults: true, quietFrom: 0, quietTo: 540, timezone: "Europe/Moscow", locale: "ru",
    });
    expect(b.channels).toEqual({ telegram: { available: true, linked: true, blocked: false }, push: { available: true, devices: 2 } });
    expect(b.streams.map((i) => [i.id, i.kind, i.lastLiveAt])).toEqual([["s3", "STREAMER", null], ["s1", "PLAYER", "2026-12-10T10:00:00.000Z"]]);
    expect(b.news.map((i) => [i.id, i.kind, i.lastPostAt])).toEqual([["s4", "MEDIA", null], ["s2", "PLAYER", "2026-12-11T00:00:00.000Z"], ["s1", "PLAYER", null]]);
  });
  it("blocked bot, no Telegram linked, no push keys", async () => {
    vi.stubEnv("VAPID_PUBLIC_KEY", "");
    const r = await call(getSpec(meRow({ telegramId: null, notificationSettings: settingsRow({ telegram: false, telegramBlockedAt: new Date() }) })), "/me/notifications");
    const b = exact(myNotificationsSchema, r.body);
    expect(b.settings.telegram).toBe(false);
    expect(b.channels).toEqual({ telegram: { available: true, linked: false, blocked: true }, push: { available: false, devices: 2 } });
  });
  it("no token → 401", async () => {
    expect((await call({}, "/me/notifications", "GET", undefined, false)).status).toBe(401);
  });
});

describe("PATCH /me/notifications", () => {
  it("upserts the given switches; turning Telegram on clears the block; locale goes to the user", async () => {
    const upsert = vi.fn((_a: unknown) => settingsRow());
    const update = vi.fn((_a: unknown) => ({}));
    const r = await call(
      { ...getSpec(), "notificationSettings.upsert": upsert, "user.update": update },
      "/me/notifications", "PATCH", { telegram: true, quietFrom: 1380, quietTo: 420, timezone: "Asia/Almaty", locale: "en" },
    );
    expect(r.status).toBe(200);
    exact(myNotificationsSchema, r.body);
    const data = { telegram: true, telegramBlockedAt: null, quietFrom: 1380, quietTo: 420, timezone: "Asia/Almaty" };
    expect(upsert.mock.calls[0][0]).toMatchObject({ where: { userId: "u1" }, create: { userId: "u1", ...data }, update: data });
    expect(update.mock.calls[0][0]).toMatchObject({ where: { id: "u1" }, data: { locale: "en" } });
  });
  it("only the locale: no settings write", async () => {
    const update = vi.fn((_a: unknown) => ({}));
    const r = await call({ ...getSpec(), "user.update": update }, "/me/notifications", "PATCH", { locale: "en" });
    expect(r.status).toBe(200);
    expect(update).toHaveBeenCalledTimes(1);
  });
  it.each([
    [{ quietFrom: 1440 }], [{ quietTo: -1 }], [{ quietFrom: 1.5 }], [{ timezone: "Mars/Base" }], [{ locale: "de" }], [{ push: "yes" }],
  ])("400 on %j", async (body) => {
    const r = await call({}, "/me/notifications", "PATCH", body);
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("invalid_body");
  });
});

describe("/me/push-subscriptions", () => {
  const body = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "BKey", auth: "auth" } };

  it("POST upserts by endpoint, moving it to this user; returns the device count", async () => {
    const upsert = vi.fn((_a: unknown) => ({}));
    const r = await call({ "pushSubscription.upsert": upsert, "pushSubscription.findMany": [], "pushSubscription.count": 1 }, "/me/push-subscriptions", "POST", body);
    expect(r.status).toBe(200);
    expect(exact(pushDevicesSchema, r.body)).toEqual({ devices: 1 });
    expect(upsert.mock.calls[0][0]).toMatchObject({
      where: { endpoint: body.endpoint },
      create: { userId: "u1", endpoint: body.endpoint, p256dh: "BKey", auth: "auth" },
      update: { userId: "u1", p256dh: "BKey", auth: "auth" },
    });
  });
  it("POST keeps at most 10 devices per user: the oldest beyond 10 are deleted", async () => {
    const del = vi.fn((_a: unknown) => ({ count: 2 }));
    const old = vi.fn((_a: any) => [{ id: "d11" }, { id: "d12" }]);
    const r = await call(
      { "pushSubscription.upsert": {}, "pushSubscription.findMany": old, "pushSubscription.deleteMany": del, "pushSubscription.count": 10 },
      "/me/push-subscriptions", "POST", body,
    );
    expect(r.body).toEqual({ devices: 10 });
    expect(old.mock.calls[0][0]).toMatchObject({ where: { userId: "u1" }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: 10 });
    expect(del.mock.calls[0][0]).toEqual({ where: { id: { in: ["d11", "d12"] } } });
  });
  it("POST with a locale also stores it", async () => {
    const update = vi.fn((_a: unknown) => ({}));
    await call({ "pushSubscription.upsert": {}, "pushSubscription.findMany": [], "pushSubscription.count": 1, "user.update": update }, "/me/push-subscriptions", "POST", { ...body, locale: "en" });
    expect(update.mock.calls[0][0]).toMatchObject({ data: { locale: "en" } });
  });
  it.each([
    ["http (not https)", { ...body, endpoint: "http://fcm.googleapis.com/x" }],
    ["not a push service", { ...body, endpoint: "https://evil.example.com/x" }],
    ["an internal host", { ...body, endpoint: "https://localhost/x" }],
    ["no keys", { endpoint: body.endpoint }],
  ])("POST 400: %s", async (_n, b) => {
    const r = await call({}, "/me/push-subscriptions", "POST", b);
    expect(r.status).toBe(400);
  });
  it.each([
    "https://fcm.googleapis.com/fcm/send/abc:APA91b", // Chrome, Edge, Opera, Brave
    "https://fcm.googleapis.com/wp/abc", // Chrome (VAPID-only endpoints)
    "https://updates.push.services.mozilla.com/wpush/v2/gAAAA", // Firefox
    "https://wns2-db5p.notify.windows.com/w/?token=BQYAAA", // Edge legacy (WNS)
    "https://web.push.apple.com/QGuQyavXutnMH", // Safari 16+, iOS 16.4+ home-screen apps
  ])("push endpoint of a real browser is allowed: %s", (e) => {
    expect(pushEndpointAllowed(e)).toBe(true);
  });
  it.each([
    "https://storage.googleapis.com/bucket/x", // any Google API host is not a push service
    "https://www.googleapis.com/x",
    "https://evil.mozaws.net/x",
    "https://anything.mozilla.com/x",
    "https://api.push.apple.com/3/device/x",
    "https://notify.windows.com.evil.example/x",
    "https://fcm.googleapis.com.evil.example/x",
    "https://fcm.googleapis.com:8443/x",
  ])("push endpoint outside the browsers' push services is refused: %s", (e) => {
    expect(pushEndpointAllowed(e)).toBe(false);
  });
  it("DELETE removes this user's device by endpoint", async () => {
    const del = vi.fn((_a: unknown) => ({ count: 1 }));
    const r = await call({ "pushSubscription.deleteMany": del, "pushSubscription.count": 0 }, "/me/push-subscriptions", "DELETE", { endpoint: body.endpoint });
    expect(exact(pushDevicesSchema, r.body)).toEqual({ devices: 0 });
    expect(del.mock.calls[0][0]).toEqual({ where: { endpoint: body.endpoint, userId: "u1" } });
  });
});

describe("POST /me/notifications/test", () => {
  const deliveryUser = {
    id: "u1", telegramId: "777", locale: "ru", notificationSettings: null,
    pushSubscriptions: [{ id: "d1", endpoint: "https://fcm.googleapis.com/x", p256dh: "k", auth: "a" }],
  };
  it("sends through every usable channel and reports each; at most once a minute", async () => {
    const r = await call({ "user.findUniqueOrThrow": deliveryUser }, "/me/notifications/test", "POST");
    expect(r.status).toBe(200);
    expect(exact(notificationTestSchema, r.body)).toEqual({ telegram: "ok", push: "ok" });
    expect(tgReplies.some((u) => u.endsWith("/sendMessage"))).toBe(true);
    const again = await call({ "user.findUniqueOrThrow": deliveryUser }, "/me/notifications/test", "POST");
    expect(again.status).toBe(429);
    expect(again.body.error).toBe("too_many");
  });
  it("nothing usable → off/off", async () => {
    const r = await call({ "user.findUniqueOrThrow": { ...deliveryUser, telegramId: null, pushSubscriptions: [] } }, "/me/notifications/test", "POST");
    expect(r.body).toEqual({ telegram: "off", push: "off" });
  });
});
