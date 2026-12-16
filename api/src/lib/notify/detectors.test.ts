// Detectors → outbox: recipients, the bell and block toggles, dedupe keys, age cut-offs, quiet hours.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { notifyStreamsLive, scanPosts, scanResults, NEW_POST_MAX_AGE_MS, RESULT_MAX_AGE_MS } from "./detectors";
import { enqueue } from "./enqueue";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

const NOW = new Date("2026-12-12T12:00:00Z"); // 15:00 MSK: outside the default quiet hours
const ago = (ms: number) => new Date(NOW.getTime() - ms);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Default settings (no row) unless given; linked Telegram, no push device unless given. */
const user = (id: string, settings: Record<string, unknown> | null = null, locale = "ru", reach: { telegramId?: string | null; pushSubscriptions?: { id: string }[] } = {}) => ({
  id, locale, telegramId: `tg-${id}`, pushSubscriptions: [] as { id: string }[], ...reach,
  notificationSettings: settings && { telegram: true, push: true, streams: true, news: true, bigResults: true, quietFrom: 0, quietTo: 540, timezone: "Europe/Moscow", ...settings },
});

type Calls = { created: any[]; subsWhere: any[]; updates: any[] };

function db(spec: FakeSpec, users: ReturnType<typeof user>[], subs: { userId: string }[]) {
  const calls: Calls = { created: [], subsWhere: [], updates: [] };
  h.db = fakePrisma({
    "subscription.findMany": (args: any) => {
      calls.subsWhere.push(args.where);
      return subs;
    },
    "user.findMany": (args: any) => users.filter((u) => args.where.id.in.includes(u.id)),
    "notification.createMany": (args: any) => {
      expect(args.skipDuplicates).toBe(true);
      calls.created.push(...args.data);
      return { count: args.data.length };
    },
    ...spec,
  });
  return calls;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "1:x");
  vi.stubEnv("FRONTEND_URL", "https://poker-loop.com");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("enqueue", () => {
  it("drops users whose block toggle is off; sendAfter = now outside quiet hours, the quiet end inside", async () => {
    const calls = db({}, [
      user("a"),
      user("b", { news: false }),
      user("c", { quietFrom: 0, quietTo: 0, timezone: "Asia/Tokyo" }),
      user("d", { quietFrom: 13 * 60, quietTo: 16 * 60 }, "en"), // 15:00 MSK is inside
    ], []);
    const n = await enqueue({
      kind: "NEW_POST", dedupeKey: "post:p1", userIds: ["a", "b", "c", "d", "a"], topic: "news", now: NOW,
      build: (l) => ({ title: l, body: null, path: "/posts/x" }),
    });
    expect(n).toBe(3);
    expect(calls.created.map((r) => r.userId)).toEqual(["a", "c", "d"]);
    expect(calls.created[0]).toMatchObject({ kind: "NEW_POST", dedupeKey: "post:p1", title: "ru", url: "https://poker-loop.com/ru/posts/x", sendAfter: NOW });
    expect(calls.created[2]).toMatchObject({ title: "en", url: "https://poker-loop.com/en/posts/x", sendAfter: new Date("2026-12-12T13:00:00Z") });
  });

  it("only users with a usable channel get a row: Telegram (on, linked, bot configured) or push (on, a device, VAPID configured)", async () => {
    const dev = [{ id: "d1" }];
    const users = [
      user("tg"), // Telegram linked, default settings
      user("unlinked", null, "ru", { telegramId: null }), // nowhere to send
      user("tgOff", { telegram: false }), // Telegram switched off, no device
      user("pushOnly", { telegram: false }, "ru", { telegramId: null, pushSubscriptions: dev }),
      user("pushOff", { push: false }, "ru", { telegramId: null, pushSubscriptions: dev }),
    ];
    const run = async () => {
      const calls = db({}, users, []);
      await enqueue({ kind: "TEST", dedupeKey: "k", userIds: users.map((u) => u.id), topic: null, now: NOW, build: () => ({ title: "t", body: null, path: "/" }) });
      return calls.created.map((r) => r.userId);
    };
    expect(await run()).toEqual(["tg"]); // bot only: push devices are useless without VAPID
    vi.stubEnv("VAPID_PUBLIC_KEY", "pub");
    vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
    vi.stubEnv("VAPID_SUBJECT", "mailto:a@b.c");
    expect(await run()).toEqual(["tg", "pushOnly"]);
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    expect(await run()).toEqual(["pushOnly"]);
  });

  it("writes in chunks of 1000 rows", async () => {
    const many = Array.from({ length: 2500 }, (_, i) => user(`u${i}`));
    const sizes: number[] = [];
    db({ "notification.createMany": (args: any) => { sizes.push(args.data.length); return { count: args.data.length }; } }, many, []);
    const n = await enqueue({ kind: "TEST", dedupeKey: "k", userIds: many.map((u) => u.id), topic: null, now: NOW, build: () => ({ title: "t", body: null, path: "/" }) });
    expect(sizes).toEqual([1000, 1000, 500]);
    expect(n).toBe(2500);
  });

  it("nothing to do without recipients or without any channel configured", async () => {
    const calls = db({}, [user("a")], []);
    expect(await enqueue({ kind: "TEST", dedupeKey: "k", userIds: [], topic: null, now: NOW, build: () => ({ title: "t", body: null, path: "/" }) })).toBe(0);
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    expect(await enqueue({ kind: "TEST", dedupeKey: "k", userIds: ["a"], topic: null, now: NOW, build: () => ({ title: "t", body: null, path: "/" }) })).toBe(0);
    expect(calls.created).toEqual([]);
  });
});

describe("notifyStreamsLive", () => {
  const stream = (o: Record<string, unknown> = {}) => ({
    id: "s1", slug: "twitch-lex", channelName: "lexpoker", title: "Turbo", startedAt: new Date("2026-12-12T11:58:00Z"),
    playerId: null, player: null, ...o,
  });
  const lex = (streams: unknown[] = []) => ({ nameEn: "Lex", nameRu: "Лекс", streams: [{ id: "s1", isLive: true, lastLiveAt: NOW }, ...streams] });

  it("followers of the channel and of its player, with the bell on; dedupe per live session", async () => {
    const calls = db({ "stream.findMany": [stream({ playerId: "p1", player: lex() })] }, [user("a"), user("b", {}, "en")], [{ userId: "a" }, { userId: "b" }]);
    await notifyStreamsLive([{ id: "s1", prevLastLiveAt: ago(DAY) }]);
    expect(calls.subsWhere[0]).toEqual({ notify: true, OR: [{ streamId: "s1" }, { playerId: "p1" }] });
    expect(calls.created).toHaveLength(2);
    expect(calls.created[0]).toMatchObject({
      userId: "a", kind: "STREAM_LIVE", dedupeKey: "live:player:p1:2026-12-12T11:58:00.000Z", title: "🔴 Лекс в эфире", body: "Turbo",
      url: "https://poker-loop.com/ru/streams/twitch-lex",
    });
    expect(calls.created[1]).toMatchObject({ title: "🔴 Lex is live", url: "https://poker-loop.com/en/streams/twitch-lex" });
  });

  it("a channel without a player: only its own followers; no startedAt → the day as the session", async () => {
    const calls = db({ "stream.findMany": [stream({ startedAt: null })] }, [user("a")], [{ userId: "a" }]);
    await notifyStreamsLive([{ id: "s1", prevLastLiveAt: null }]);
    expect(calls.subsWhere[0]).toEqual({ notify: true, OR: [{ streamId: "s1" }] });
    expect(calls.created[0]).toMatchObject({ dedupeKey: "live:s1:2026-12-12", title: "🔴 lexpoker в эфире" });
  });

  it("a player live on two platforms: one notification (same check → the first; already live elsewhere → none)", async () => {
    const both = lex([{ id: "s2", isLive: true, lastLiveAt: NOW }]);
    let calls = db({
      "stream.findMany": [stream({ playerId: "p1", player: both }), stream({ id: "s2", slug: "youtube-lex", playerId: "p1", player: both })],
    }, [user("a")], [{ userId: "a" }]);
    await notifyStreamsLive([{ id: "s1", prevLastLiveAt: null }, { id: "s2", prevLastLiveAt: null }]);
    expect(calls.created.map((r) => r.url)).toEqual(["https://poker-loop.com/ru/streams/twitch-lex"]);

    calls = db({ "stream.findMany": [stream({ id: "s2", playerId: "p1", player: both })] }, [user("a")], [{ userId: "a" }]);
    await notifyStreamsLive([{ id: "s2", prevLastLiveAt: null }]);
    expect(calls.created).toEqual([]);

    const recently = lex([{ id: "s2", isLive: false, lastLiveAt: ago(10 * MIN) }]);
    calls = db({ "stream.findMany": [stream({ playerId: "p1", player: recently })] }, [user("a")], [{ userId: "a" }]);
    await notifyStreamsLive([{ id: "s1", prevLastLiveAt: null }]);
    expect(calls.created).toEqual([]);
  });

  it("live within the previous 30 min (a flapping stream): skipped", async () => {
    const calls = db({ "stream.findMany": () => { throw new Error("not loaded"); } }, [user("a")], [{ userId: "a" }]);
    await notifyStreamsLive([{ id: "s1", prevLastLiveAt: ago(20 * MIN) }]);
    expect(calls.created).toEqual([]);
  });

  it("streams toggle off: nobody", async () => {
    const calls = db({ "stream.findMany": [stream()] }, [user("a", { streams: false })], [{ userId: "a" }]);
    await notifyStreamsLive([{ id: "s1", prevLastLiveAt: null }]);
    expect(calls.created).toEqual([]);
  });
});

describe("scanPosts", () => {
  const post = (o: Record<string, unknown> = {}) => ({
    id: "p1", slug: "lex-wins", title: "Лекс выиграл", titleEn: "Lex wins", text: "t", textEn: null,
    playerId: "pl1", mediaSourceId: null, player: { nameEn: "Lex", nameRu: "Лекс" }, mediaSource: null,
    players: [{ playerId: "pl1" }, { playerId: "pl2" }], ...o,
  });

  it("old unnotified posts are marked without sending; fresh ones notify followers of any player or the media (once per user), then get marked", async () => {
    const updates: any[] = [];
    const calls = db({
      "post.updateMany": (args: any) => { updates.push(args); return { count: 1 }; },
      "post.findMany": (args: any) => {
        // insertedAt, not createdAt: a delayed post carries its source date in createdAt
        expect(args.where).toEqual({ published: true, notifiedAt: null, insertedAt: { gte: ago(NEW_POST_MAX_AGE_MS) } });
        expect(args.orderBy).toEqual({ insertedAt: "asc" });
        return [post({ mediaSourceId: "m1" })];
      },
    }, [user("a"), user("b")], [{ userId: "a" }, { userId: "b" }, { userId: "a" }]);
    await scanPosts();
    expect(updates[0]).toEqual({ where: { published: true, notifiedAt: null, insertedAt: { lt: ago(NEW_POST_MAX_AGE_MS) } }, data: { notifiedAt: NOW } });
    expect(calls.subsWhere[0]).toEqual({ notify: true, OR: [{ playerId: { in: ["pl1", "pl2"] } }, { mediaSourceId: "m1" }] });
    expect(calls.created.map((r) => [r.userId, r.dedupeKey, r.title, r.body, r.url])).toEqual([
      ["a", "post:p1", "Лекс выиграл", "Лекс", "https://poker-loop.com/ru/posts/lex-wins"],
      ["b", "post:p1", "Лекс выиграл", "Лекс", "https://poker-loop.com/ru/posts/lex-wins"],
    ]);
    expect(updates[1]).toEqual({ where: { id: "p1", notifiedAt: null }, data: { notifiedAt: NOW } });
  });

  it("a post with no players and no media: marked, nobody asked", async () => {
    const updates: any[] = [];
    const calls = db({
      "post.updateMany": (args: any) => { updates.push(args); return { count: 1 }; },
      "post.findMany": [post({ playerId: null, player: null, players: [] })],
    }, [], []);
    await scanPosts();
    expect(calls.subsWhere).toEqual([]);
    expect(updates).toHaveLength(2);
  });

  it("news toggle off: nobody; the post is still marked", async () => {
    const updates: any[] = [];
    const calls = db({
      "post.updateMany": (args: any) => { updates.push(args); return { count: 1 }; },
      "post.findMany": [post()],
    }, [user("a", { news: false })], [{ userId: "a" }]);
    await scanPosts();
    expect(calls.created).toEqual([]);
    expect(updates[1].where).toEqual({ id: "p1", notifiedAt: null });
  });

  it("an error on one post leaves it unmarked (retried next tick) and the others go on", async () => {
    const updates: any[] = [];
    let n = 0;
    db({
      "post.updateMany": (args: any) => { updates.push(args); return { count: 1 }; },
      "post.findMany": [post({ id: "bad" }), post({ id: "ok" })],
      "subscription.findMany": () => { if (n++ === 0) throw new Error("boom"); return []; },
    }, [], []);
    await scanPosts();
    expect(updates.slice(1).map((u) => u.where.id)).toEqual(["ok"]);
    expect(console.error).toHaveBeenCalled();
  });

  it("no channel configured: only marks", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    const updates: any[] = [];
    db({
      "post.updateMany": (args: any) => { updates.push(args); return { count: 1 }; },
      "post.findMany": [{ id: "p1" }],
    }, [], []);
    await scanPosts();
    expect(updates[1]).toEqual({ where: { id: { in: ["p1"] }, notifiedAt: null }, data: { notifiedAt: NOW } });
  });
});

describe("scanResults", () => {
  const result = (o: Record<string, unknown> = {}) => ({
    id: "r1", playerId: "pl1", externalId: null, position: 1, prizeUsd: 50_000, date: ago(2 * DAY), tournamentName: "Main Event", seriesName: "EPT",
    event: null, player: { slug: "lex", nameEn: "Lex", nameRu: "Лекс" }, ...o,
  });

  it("top-3 or $100 000+ within 14 days notify followers (bell ignored); every scanned row is marked", async () => {
    const updates: any[] = [];
    const calls = db({
      "playerResult.updateMany": (args: any) => { updates.push(args); return { count: 1 }; },
      "playerResult.findMany": (args: any) => {
        expect(args.where).toEqual({ notifiedAt: null, createdAt: { gte: ago(RESULT_MAX_AGE_MS) } });
        return [
          result(),
          result({ id: "r2", position: 9, prizeUsd: 120_000, externalId: "hm-77" }),
          result({ id: "r3", position: 9, prizeUsd: 99_000 }),
          result({ id: "r4", position: 1, date: ago(20 * DAY) }),
          result({ id: "r5", position: 2, date: null }),
        ];
      },
    }, [user("a")], [{ userId: "a" }]);
    await scanResults();
    expect(updates[0]).toEqual({ where: { notifiedAt: null, createdAt: { lt: ago(RESULT_MAX_AGE_MS) } }, data: { notifiedAt: NOW } });
    expect(calls.subsWhere[0]).toEqual({ playerId: "pl1" });
    // a Hendon Mob id outlives a re-imported row: the key uses it when there is one
    expect(calls.created.map((r) => r.dedupeKey)).toEqual(["result:r1", "result:pl1:hm-77"]);
    expect(calls.created[0].title.replace(/\s/g, " ")).toBe("🏆 Лекс: 1 место в Main Event — $50 000");
    expect(calls.created[0].url).toBe("https://poker-loop.com/ru/players/lex");
    expect(updates.at(-1)).toEqual({ where: { id: { in: ["r1", "r2", "r3", "r4", "r5"] }, notifiedAt: null }, data: { notifiedAt: NOW } });
  });

  it("bigResults off: nobody", async () => {
    const calls = db({
      "playerResult.updateMany": { count: 0 },
      "playerResult.findMany": [result()],
    }, [user("a", { bigResults: false })], [{ userId: "a" }]);
    await scanResults();
    expect(calls.created).toEqual([]);
  });
});
