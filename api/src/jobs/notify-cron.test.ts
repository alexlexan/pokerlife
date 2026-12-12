// Dispatcher: due rows → channels; sent / retried / skipped; blocked bot and gone devices; scanners first; never throws.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const h = vi.hoisted(() => ({
  db: null as unknown,
  scanPosts: vi.fn(async () => {}),
  scanResults: vi.fn(async () => {}),
}));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));
vi.mock("../lib/notify/detectors", () => ({ scanPosts: h.scanPosts, scanResults: h.scanResults }));

import { dispatch, resetNotifyState, startNotifyCron, stopNotifyCron, STREAM_LIVE_MAX_AGE_MS, RETRY_MS } from "./notify-cron";
import { setTelegramFetch } from "../lib/notify/telegram";
import { setPushSender } from "../lib/notify/push";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";

const NOW = new Date("2026-12-12T12:00:00Z");
const row = (o: Record<string, unknown> = {}) => ({
  id: "n1", userId: "u1", kind: "NEW_POST", title: "T", body: null, url: "https://pokerlife.ru/posts/x", createdAt: NOW, ...o,
});
const user = (o: Record<string, unknown> = {}) => ({
  id: "u1", telegramId: "777", notificationSettings: null, pushSubscriptions: [{ id: "d1", endpoint: "https://push/d1", p256dh: "k", auth: "a" }], ...o,
});

let tgStatus: number;
let pushError: number | null;
let updates: { where: any; data: any }[];
let settingsUpserts: any[];
let deletedDevices: any[];

function db(rows: unknown[], users: unknown[], spec: FakeSpec = {}) {
  updates = [];
  settingsUpserts = [];
  deletedDevices = [];
  h.db = fakePrisma({
    "notification.deleteMany": { count: 0 },
    "notification.findMany": (args: any) => {
      expect(args.where).toEqual({ sentAt: null, sendAfter: { lte: NOW }, attempts: { lt: 5 } });
      return rows;
    },
    "user.findMany": users,
    "notification.update": (args: any) => { updates.push(args); return {}; },
    "notificationSettings.upsert": (args: any) => { settingsUpserts.push(args); return {}; },
    "pushSubscription.deleteMany": (args: any) => { deletedDevices.push(args.where); return { count: 1 }; },
    ...spec,
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "1:x");
  vi.stubEnv("VAPID_PUBLIC_KEY", "pub");
  vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
  vi.stubEnv("VAPID_SUBJECT", "mailto:a@b.c");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
  tgStatus = 200;
  pushError = null;
  setTelegramFetch((async () => new Response(JSON.stringify({ ok: tgStatus === 200, description: "x" }), { status: tgStatus })) as unknown as typeof fetch);
  setPushSender({
    sendNotification: async () => {
      if (pushError) throw Object.assign(new Error("push"), { statusCode: pushError });
      return {};
    },
  });
  h.scanPosts.mockClear();
  h.scanResults.mockClear();
  resetNotifyState();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  setTelegramFetch(null);
  setPushSender(null);
});

describe("dispatch", () => {
  it("runs the scanners, then sends through both channels and marks the row sent with the channels that worked", async () => {
    db([row()], [user()]);
    expect(await dispatch()).toEqual({ sent: 1, retried: 0 });
    expect(h.scanPosts).toHaveBeenCalled();
    expect(h.scanResults).toHaveBeenCalled();
    expect(updates).toEqual([{ where: { id: "n1" }, data: { sentAt: NOW, channels: ["telegram", "push"] } }]);
  });

  it("switches respected: telegram off, push off → no usable channel → marked sent with no channels", async () => {
    db([row()], [user({ notificationSettings: { telegram: false, push: false } })]);
    await dispatch();
    expect(updates[0].data).toEqual({ sentAt: NOW, channels: [] });
  });

  it("every channel failed → attempts + 1, retried in 5 min", async () => {
    tgStatus = 500;
    pushError = 500;
    db([row()], [user()]);
    expect(await dispatch()).toEqual({ sent: 0, retried: 1 });
    expect(updates[0].data).toEqual({ attempts: { increment: 1 }, sendAfter: new Date(NOW.getTime() + RETRY_MS) });
  });

  it("one channel works: sent", async () => {
    tgStatus = 500;
    db([row()], [user()]);
    await dispatch();
    expect(updates[0].data).toEqual({ sentAt: NOW, channels: ["push"] });
  });

  it("403 from the bot: Telegram switched off for the user (blockedAt); a gone device is deleted", async () => {
    tgStatus = 403;
    pushError = 410;
    db([row()], [user()]);
    await dispatch();
    expect(settingsUpserts[0]).toEqual({
      where: { userId: "u1" }, create: { userId: "u1", telegram: false, telegramBlockedAt: NOW }, update: { telegram: false, telegramBlockedAt: NOW },
    });
    expect(deletedDevices[0]).toEqual({ id: { in: ["d1"] } });
    expect(updates[0].data).toEqual({ sentAt: NOW, channels: [] });
  });

  it("a stream-live row older than 2 h is dropped (marked sent, nothing delivered)", async () => {
    setTelegramFetch((async () => { throw new Error("must not send"); }) as unknown as typeof fetch);
    db([row({ kind: "STREAM_LIVE", createdAt: new Date(NOW.getTime() - STREAM_LIVE_MAX_AGE_MS - 1) })], [user()]);
    await dispatch();
    expect(updates[0].data).toEqual({ sentAt: NOW, channels: [] });
  });

  it("no channel configured: scanners run, the outbox is not read", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    vi.stubEnv("VAPID_PUBLIC_KEY", "");
    db([], [], { "notification.findMany": () => { throw new Error("must not read"); } });
    expect(await dispatch()).toEqual({ sent: 0, retried: 0 });
    expect(h.scanPosts).toHaveBeenCalled();
  });

  it("a failing scanner does not stop delivery", async () => {
    h.scanPosts.mockRejectedValueOnce(new Error("scan"));
    db([row()], [user()]);
    expect(await dispatch()).toEqual({ sent: 1, retried: 0 });
    expect(console.error).toHaveBeenCalled();
  });

  it("deletes rows older than 30 days (at most once an hour)", async () => {
    const deletes: any[] = [];
    db([], [], { "notification.deleteMany": (args: any) => { deletes.push(args.where); return { count: 0 }; } });
    await dispatch();
    await dispatch();
    expect(deletes).toEqual([{ createdAt: { lt: new Date(NOW.getTime() - 30 * 24 * 3600_000) } }]);
  });
});

describe("start / stop", () => {
  it("stop waits for the running tick; a throwing tick never escapes", async () => {
    vi.useRealTimers();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    h.scanPosts.mockImplementationOnce(async () => { await gate; throw new Error("late"); });
    h.db = fakePrisma({ "notification.deleteMany": { count: 0 }, "notification.findMany": [], "user.findMany": [] });
    startNotifyCron();
    const stopped = stopNotifyCron();
    let resolved = false;
    void stopped.then(() => (resolved = true));
    await new Promise((r) => setTimeout(r, 10));
    expect(resolved).toBe(false);
    release();
    await stopped;
    expect(resolved).toBe(true);
  });
});
