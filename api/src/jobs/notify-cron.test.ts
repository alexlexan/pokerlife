// Dispatcher: due rows → channels; sent / retried / skipped; blocked bot and gone devices; scanners first; never throws.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const h = vi.hoisted(() => ({
  db: null as unknown,
  scanPosts: vi.fn(async () => {}),
  scanResults: vi.fn(async () => {}),
}));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));
vi.mock("../lib/notify/detectors", () => ({ scanPosts: h.scanPosts, scanResults: h.scanResults }));

import { dispatch, resetNotifyState, startNotifyCron, stopNotifyCron, STREAM_LIVE_MAX_AGE_MS, RETRY_MS, BATCH, MAX_ATTEMPTS, CONCURRENCY, RUN_BUDGET_MS } from "./notify-cron";
import { setTelegramFetch } from "../lib/notify/telegram";
import { setPushSender } from "../lib/notify/push";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";

const NOW = new Date("2026-12-12T12:00:00Z");
const row = (o: Record<string, unknown> = {}) => ({
  id: "n1", userId: "u1", kind: "NEW_POST", dedupeKey: "post:p1", title: "T", body: null, url: "https://poker-loop.com/posts/x", createdAt: NOW, ...o,
});
const user = (o: Record<string, unknown> = {}) => ({
  id: "u1", telegramId: "777", notificationSettings: null, pushSubscriptions: [{ id: "d1", endpoint: "https://fcm.googleapis.com/fcm/send/d1", p256dh: "k", auth: "a" }], ...o,
});

/** A settings row (defaults of the schema) with overrides. */
const settings = (o: Record<string, unknown> = {}) => ({
  telegram: true, push: true, streams: true, news: true, bigResults: true, quietFrom: 0, quietTo: 540, timezone: "Europe/Moscow", ...o,
});
/** Quiet 23:00–09:00 Moscow (UTC+3). */
const NIGHT = { quietFrom: 23 * 60, quietTo: 9 * 60, timezone: "Europe/Moscow" };

/** The targets are still there: post p1 is published and every user follows its player with the bell on. */
const TARGETS_LIVE: FakeSpec = {
  "post.findMany": [{ id: "p1", published: true, playerId: "pl1", mediaSourceId: null, players: [] }],
  "subscription.findMany": (args: any) => args.where.userId.in.map((userId: string) => ({ userId, playerId: "pl1", mediaSourceId: null, streamId: null, notify: true })),
};

let tgStatus: number;
let pushError: number | null;
let updates: { where: any; data: any }[];
let settingsUpserts: any[];
let deletedDevices: any[];
let claims: { sql: string; values: unknown[] }[];

function db(rows: unknown[], users: unknown[], spec: FakeSpec = {}) {
  updates = [];
  settingsUpserts = [];
  deletedDevices = [];
  claims = [];
  h.db = fakePrisma({
    "notification.deleteMany": { count: 0 },
    $queryRaw: (sql: string, values: unknown[]) => {
      claims.push({ sql, values });
      return claims.length === 1 ? rows : []; // the dispatcher claims until the outbox is drained
    },
    "user.findMany": users,
    "notification.update": (args: any) => { updates.push(args); return {}; },
    "notificationSettings.upsert": (args: any) => { settingsUpserts.push(args); return {}; },
    "pushSubscription.deleteMany": (args: any) => { deletedDevices.push(args.where); return { count: 1 }; },
    ...TARGETS_LIVE,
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

  it("claims due rows atomically with a 10-min lease, stream-live first, skipping rows another run holds", async () => {
    db([row()], [user()]);
    await dispatch();
    const sql = claims[0].sql.replace(/\s+/g, " ");
    expect(sql).toContain(`UPDATE "Notification" SET "sendAfter" = now() + interval '10 minutes'`);
    expect(sql).toContain(`WHERE "sentAt" IS NULL AND "sendAfter" <= now() AND attempts < ?`);
    expect(sql).toContain(`ORDER BY (kind = 'STREAM_LIVE') DESC, "sendAfter" LIMIT ? FOR UPDATE SKIP LOCKED`);
    expect(sql).toContain("RETURNING");
    expect(sql).toContain('"dedupeKey"');
    expect(claims[0].values).toEqual([MAX_ATTEMPTS, BATCH]);
  });

  it("the kind's block toggle is re-checked at send time: off now → marked sent, nothing delivered", async () => {
    setTelegramFetch((async () => { throw new Error("must not send"); }) as unknown as typeof fetch);
    setPushSender({ sendNotification: async () => { throw new Error("must not send"); } });
    db([row({ id: "a", kind: "NEW_POST" }), row({ id: "b", kind: "STREAM_LIVE" }), row({ id: "c", kind: "BIG_RESULT" })],
      [user({ notificationSettings: settings({ news: false, streams: false, bigResults: false }) })]);
    await dispatch();
    expect(updates.map((u) => [u.where.id, u.data])).toEqual([["b", { sentAt: NOW, channels: [] }], ["a", { sentAt: NOW, channels: [] }], ["c", { sentAt: NOW, channels: [] }]]);
  });

  it("a blocked bot and gone devices are skipped for the user's later rows in the same batch", async () => {
    let tgCalls = 0;
    let pushCalls = 0;
    setTelegramFetch((async () => { tgCalls++; return new Response(JSON.stringify({ ok: false, description: "blocked" }), { status: 403 }); }) as unknown as typeof fetch);
    setPushSender({ sendNotification: async () => { pushCalls++; throw Object.assign(new Error("gone"), { statusCode: 410 }); } });
    db([row({ id: "a" }), row({ id: "b" }), row({ id: "c" })], [user()]);
    await dispatch();
    expect([tgCalls, pushCalls]).toEqual([1, 1]);
    expect(settingsUpserts).toHaveLength(1);
    expect(updates.map((u) => u.data)).toEqual(Array(3).fill({ sentAt: NOW, channels: [] }));
  });

  it("sends up to CONCURRENCY users in parallel; one user's rows go one at a time", async () => {
    let inFlight = 0;
    let peak = 0;
    const perUser = new Map<string, number>();
    let userOverlap = false;
    setPushSender({ sendNotification: async () => ({}) });
    setTelegramFetch((async (_url: string, init: RequestInit) => {
      const chat = JSON.parse(init.body as string).chat_id as string;
      inFlight++;
      peak = Math.max(peak, inFlight);
      perUser.set(chat, (perUser.get(chat) ?? 0) + 1);
      if (perUser.get(chat)! > 1) userOverlap = true;
      await new Promise((r) => setTimeout(r, 5));
      perUser.set(chat, perUser.get(chat)! - 1);
      inFlight--;
      return new Response(JSON.stringify({ ok: true }));
    }) as unknown as typeof fetch);
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true });
    vi.setSystemTime(NOW);
    const users = Array.from({ length: 25 }, (_, i) => user({ id: `u${i}`, telegramId: `t${i}`, pushSubscriptions: [] }));
    const rows = users.flatMap((u) => [row({ id: `${u.id}-1`, userId: u.id }), row({ id: `${u.id}-2`, userId: u.id })]);
    db(rows, users);
    h.db = fakePrisma({
      "notification.deleteMany": { count: 0 }, $queryRaw: (() => { let n = 0; return () => (n++ ? [] : rows); })(), "user.findMany": users,
      "notification.update": () => ({}), ...TARGETS_LIVE,
    });
    const r = await dispatch();
    expect(r.sent).toBe(50);
    expect(peak).toBe(CONCURRENCY);
    expect(userOverlap).toBe(false);
  });

  it("claims batch after batch until the outbox is drained", async () => {
    const batches = [[row({ id: "a" })], [row({ id: "b" })], [row({ id: "c" })]];
    db([], [user()], { $queryRaw: (sql: string, values: unknown[]) => { claims.push({ sql, values }); return batches.shift() ?? []; } });
    expect(await dispatch()).toEqual({ sent: 3, retried: 0 });
    expect(claims).toHaveLength(4);
    expect(updates.map((u) => u.where.id)).toEqual(["a", "b", "c"]);
  });

  it("stops claiming once the run's time budget is spent (the next tick goes on)", async () => {
    let n = 0;
    db([], [user()], {
      $queryRaw: (sql: string, values: unknown[]) => {
        claims.push({ sql, values });
        if (n++) vi.setSystemTime(new Date(Date.now() + 20_000)); // each batch takes 20 s
        return [row({ id: `r${n}` })];
      },
    });
    await dispatch();
    expect(RUN_BUDGET_MS).toBeLessThan(60_000);
    expect(claims.length).toBe(Math.ceil(RUN_BUDGET_MS / 20_000) + 1);
  });

  it("switches respected: telegram off, push off → no usable channel → marked sent with no channels", async () => {
    db([row()], [user({ notificationSettings: settings({ telegram: false, push: false }) })]);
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

  it("a retry that would land in quiet hours waits for their end (22:58 failure → 09:00, not 23:03)", async () => {
    vi.setSystemTime(new Date("2026-12-12T19:58:00Z")); // 22:58 Moscow
    tgStatus = 500;
    pushError = 500;
    db([row({ createdAt: new Date() })], [user({ notificationSettings: settings(NIGHT) })]);
    expect(await dispatch()).toEqual({ sent: 0, retried: 1 });
    expect(updates[0].data).toEqual({ attempts: { increment: 1 }, sendAfter: new Date("2026-12-13T06:00:00Z") });
  });

  it("a row claimed inside quiet hours (a lease that ran out after a crash) is put off to their end, not sent", async () => {
    setTelegramFetch((async () => { throw new Error("must not send"); }) as unknown as typeof fetch);
    setPushSender({ sendNotification: async () => { throw new Error("must not send"); } });
    vi.setSystemTime(new Date("2026-12-12T20:05:00Z")); // 23:05 Moscow
    db([row({ createdAt: new Date("2026-12-12T19:50:00Z") })], [user({ notificationSettings: settings(NIGHT) })]);
    expect(await dispatch()).toEqual({ sent: 0, retried: 0 });
    expect(updates).toEqual([{ where: { id: "n1" }, data: { sendAfter: new Date("2026-12-13T06:00:00Z") } }]);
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

  it("a row whose target is gone (post unpublished, unfollowed) is dropped unsent — marked sent with no channels", async () => {
    setTelegramFetch((async () => { throw new Error("must not send"); }) as unknown as typeof fetch);
    setPushSender({ sendNotification: async () => { throw new Error("must not send"); } });
    db([row({ id: "a", dedupeKey: "post:p1" }), row({ id: "b", dedupeKey: "post:p2" })], [user()], {
      "post.findMany": [
        { id: "p1", published: true, playerId: "pl1", mediaSourceId: null, players: [] },
        { id: "p2", published: false, playerId: "pl1", mediaSourceId: null, players: [] },
      ],
      "subscription.findMany": [{ userId: "u1", playerId: "pl1", mediaSourceId: null, streamId: null, notify: false }], // bell off since
    });
    expect(await dispatch()).toEqual({ sent: 0, retried: 0 });
    expect(updates).toEqual([{ where: { id: "a" }, data: { sentAt: NOW, channels: [] } }, { where: { id: "b" }, data: { sentAt: NOW, channels: [] } }]);
  });

  it("no channel configured: scanners run, the outbox is not read", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    vi.stubEnv("VAPID_PUBLIC_KEY", "");
    db([], [], { $queryRaw: () => { throw new Error("must not read"); } });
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
    h.db = fakePrisma({ "notification.deleteMany": { count: 0 }, $queryRaw: [], "user.findMany": [] });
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
