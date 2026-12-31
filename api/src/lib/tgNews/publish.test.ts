// Digest publisher against a small in-memory store: slots, carry-over, retries, no duplicates, edits, removals.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as any }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { setBotFetch } from "./bot";
import { MAX_ATTEMPTS, RETRY_MS, UNAVAILABLE_MS, publishNews, resetNewsState } from "./publish";

const START = new Date("2026-12-22T12:00:00Z"); // 15:00 in Moscow: no slot is due
const EVENING = new Date("2026-12-22T16:00:30Z");
const MORNING = new Date("2026-12-23T06:00:30Z");
let posts: any[], rows: any[], digests: any[], config: Map<string, string>;
let calls: { method: string; body: any }[];
let answer: (method: string) => Response | Error;

const ok = () => new Response(JSON.stringify({ ok: true, result: { message_id: 100 + calls.length } }));
const fail = (status: number, description: string) => new Response(JSON.stringify({ ok: false, description }), { status });
const go = (d: Date) => vi.setSystemTime(d);
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);
const sent = () => calls.filter((c) => c.method === "sendMessage");
const addPost = (id: string, o: any = {}) =>
  posts.push({
    id, slug: id, title: `RU ${id}`, titleEn: `EN ${id}`, text: "Текст", textEn: "Text", brief: `Абзац ${id}`, briefEn: `Brief ${id}`, priority: 3,
    mediaUrls: ["https://cdn/a.jpg"], mediaHiddenEn: [], origin: "WEB", published: true, hideEn: false, insertedAt: new Date(), updatedAt: new Date(), ...o,
  });
const edit = (id: string, o: any) => Object.assign(posts.find((p) => p.id === id), o, { updatedAt: new Date() });
const dup = () => Object.assign(new Error("dup"), { code: "P2002" });
const due = (r: any) => !r.nextAttemptAt || r.nextAttemptAt <= new Date();
const newRow = (data: any) => ({ id: `r${Math.random()}`, state: "SENDING", attempts: 1, messageId: null, nextAttemptAt: null, sentAt: null, hash: null, postUpdatedAt: null, digestId: null, position: null, ...data });

function store() {
  return {
    config: { upsert: async ({ where, create }: any) => {
      if (!config.has(where.key)) config.set(where.key, create.value);
      return { key: where.key, value: config.get(where.key) };
    } },
    post: {
      findUnique: async ({ where }: any) => posts.find((p) => p.id === where.id) ?? null,
      findMany: async ({ where }: any) => posts
        .filter((p) => where.id ? where.id.in.includes(p.id)
          : p.origin !== where.origin.not && p.published && (where.hideEn === undefined || p.hideEn === where.hideEn) && p.insertedAt >= where.insertedAt.gte)
        .map((p) => ({ ...p })),
    },
    channelPost: {
      findMany: async ({ where }: any) => rows.filter((r) => {
        if (where.digestId) return r.digestId === where.digestId;
        if (where.postId) return r.lang === where.lang && where.postId.in.includes(r.postId);
        return r.lang === where.lang && r.digestId === null && r.state === "SENT" && r.messageId != null && r.sentAt >= where.sentAt.gte && due(r);
      }).sort((a, b) => a.position - b.position).map((r) => ({ ...r })),
      update: async ({ where, data }: any) => Object.assign(rows.find((r) => r.id === where.id), data),
      updateMany: async ({ where, data }: any) => { rows.filter((r) => r.digestId === where.digestId).forEach((r) => Object.assign(r, data)); },
      deleteMany: async ({ where }: any) => { rows = rows.filter((r) => r.digestId !== where.digestId); },
    },
    channelDigest: {
      findUnique: async ({ where }: any) => digests.find((d) => d.lang === where.lang_slot.lang && d.slot === where.lang_slot.slot) ?? null,
      findMany: async ({ where }: any) => digests.filter((d) => d.lang === where.lang && d.state === where.state
        && (where.slot ? d.slot !== where.slot.not : d.messageId != null && d.sentAt >= where.sentAt.gte && due(d))).map((d) => ({ ...d })),
      create: async ({ data: { posts: nested, ...data } }: any) => {
        if (digests.some((d) => d.lang === data.lang && d.slot === data.slot)) throw dup();
        const items = nested?.create ?? [];
        if (items.some((i: any) => rows.some((r) => r.postId === i.postId && r.lang === i.lang))) throw dup();
        const d = { id: `d${digests.length}`, state: "SENDING", attempts: 1, messageId: null, nextAttemptAt: null, sentAt: null, hash: null, stamp: null, ...data };
        digests.push(d);
        items.forEach((i: any) => rows.push(newRow({ ...i, digestId: d.id })));
        return { id: d.id };
      },
      update: async ({ where, data }: any) => Object.assign(digests.find((d) => d.id === where.id), data),
      updateMany: async ({ where, data }: any) => {
        const m = digests.filter((d) => d.id === where.id && d.state === where.state && d.attempts === where.attempts);
        m.forEach((d) => Object.assign(d, data));
        return { count: m.length };
      },
      delete: async ({ where }: any) => {
        digests = digests.filter((d) => d.id !== where.id);
        rows = rows.filter((r) => r.digestId !== where.id);
      },
    },
  };
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  go(START);
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "1:x");
  vi.stubEnv("TELEGRAM_NEWS_RU", "@ru");
  vi.stubEnv("TELEGRAM_NEWS_EN", "");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  posts = []; rows = []; digests = []; config = new Map(); calls = [];
  answer = ok;
  h.db = store();
  resetNewsState();
  setBotFetch((async (url: string, init: any) => {
    const method = url.split("/").pop()!;
    calls.push({ method, body: JSON.parse(init.body) });
    const a = answer(method);
    if (a instanceof Error) throw a;
    return a;
  }) as any);
  addPost("old", { insertedAt: new Date(START.getTime() - 60_000) });
  await publishNews(); // first run: the start point
  later(60_000);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  setBotFetch(null);
});

describe("sending", () => {
  it("waits for the slot, then sends one digest, the most important first", async () => {
    addPost("a"); addPost("b", { priority: 1 });
    addPost("tg", { origin: "TG" }); addPost("hidden", { published: false });
    await publishNews();
    expect(calls).toEqual([]);
    go(EVENING);
    await publishNews();
    await publishNews();
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toMatchObject({ chat_id: "@ru", link_preview_options: { url: "https://cdn/a.jpg", show_above_text: true } });
    const text: string = calls[0].body.text;
    expect(text).toContain("Покер за день");
    expect(text.indexOf("RU b")).toBeLessThan(text.indexOf("RU a"));
    expect(text).not.toMatch(/RU (old|tg|hidden)/);
    expect(digests[0]).toMatchObject({ slot: "2026-12-22-evening", state: "SENT", messageId: 101 });
    expect(rows.map((r) => [r.postId, r.position, r.state])).toEqual([["b", 0, "SENT"], ["a", 1, "SENT"]]);
  });

  it("sends nothing without news, also when a post appears later in the same slot", async () => {
    go(EVENING);
    await publishNews();
    addPost("a"); addPost("b");
    later(60_000);
    await publishNews();
    expect(calls).toEqual([]);
    go(MORNING);
    await publishNews();
    expect(sent()).toHaveLength(1);
  });

  it("holds a single news post once, then sends it even alone", async () => {
    addPost("a");
    go(EVENING);
    await publishNews();
    expect(calls).toEqual([]);
    go(MORNING);
    await publishNews();
    expect(sent()).toHaveLength(1);
    expect(calls[0].body.text).toContain("RU a");
  });

  it("does not repeat posts sent one by one before the digests", async () => {
    addPost("a"); addPost("b"); addPost("c");
    rows.push(newRow({ postId: "a", lang: "ru", chat: "@ru", state: "SENT", messageId: 5, sentAt: new Date(), postUpdatedAt: new Date() }));
    go(EVENING);
    await publishNews();
    expect(calls).toHaveLength(1);
    expect(calls[0].body.text).not.toContain("RU a");
  });

  it("EN goes by New York time, without untranslated and hideEn posts", async () => {
    vi.stubEnv("TELEGRAM_NEWS_RU", "");
    vi.stubEnv("TELEGRAM_NEWS_EN", "@en");
    await publishNews(); // start point of the EN channel
    later(1000);
    addPost("a"); addPost("b"); addPost("no", { hideEn: true }); addPost("raw", { textEn: null });
    go(new Date("2026-12-22T13:59:00Z")); // 08:59 in New York
    await publishNews();
    expect(calls).toEqual([]);
    go(new Date("2026-12-22T14:00:30Z"));
    await publishNews();
    expect(calls[0].body.chat_id).toBe("@en");
    expect(calls[0].body.text).toMatch(/EN a[\s\S]*EN b/);
    expect(calls[0].body.text).not.toMatch(/EN (no|raw)/);
  });

  it("retries a refusal, gives up after MAX_ATTEMPTS and leaves the news to the next digest", async () => {
    answer = () => fail(400, "Bad Request: something");
    addPost("a"); addPost("b");
    go(EVENING);
    for (let i = 0; i < MAX_ATTEMPTS + 2; i++) { await publishNews(); await publishNews(); later(RETRY_MS); }
    expect(sent()).toHaveLength(MAX_ATTEMPTS);
    expect(digests[0].state).toBe("FAILED");
    expect(rows).toEqual([]);
    answer = ok;
    go(MORNING);
    await publishNews();
    expect(digests[1]).toMatchObject({ slot: "2026-12-23-morning", state: "SENT" });
  });

  it("gives the news of a digest still in retry to the next slot", async () => {
    answer = () => fail(400, "Bad Request: something");
    addPost("a"); addPost("b");
    go(new Date(EVENING.getTime() + 179 * 60_000));
    await publishNews();
    answer = ok;
    go(MORNING);
    await publishNews();
    expect(digests.map((d) => d.state)).toEqual(["FAILED", "SENT"]);
    expect(rows).toHaveLength(2);
  });

  it("does not repeat a digest that got no answer, nor its news", async () => {
    answer = () => Object.assign(new Error("timeout"), { name: "TimeoutError" });
    addPost("a"); addPost("b");
    go(EVENING);
    await publishNews();
    answer = ok;
    later(60 * 60_000);
    await publishNews();
    go(MORNING);
    await publishNews();
    expect(sent()).toHaveLength(1);
  });

  it("spends nothing while the bot cannot post, and sends once it can", async () => {
    answer = () => fail(403, "Forbidden: bot is not a member of the channel chat");
    addPost("a"); addPost("b");
    go(EVENING);
    await publishNews();
    await publishNews();
    expect(sent()).toHaveLength(1);
    expect([digests, rows]).toEqual([[], []]);
    answer = ok;
    later(UNAVAILABLE_MS);
    await publishNews();
    expect(digests[0]).toMatchObject({ state: "SENT", attempts: 1 });
  });

  it("is off without a token", async () => {
    addPost("a"); addPost("b");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    go(EVENING);
    await publishNews();
    expect(calls).toEqual([]);
  });
});

describe("after sending", () => {
  beforeEach(async () => {
    addPost("a"); addPost("b");
    go(EVENING);
    await publishNews();
    later(60_000);
  });

  it("repeats an edit once; a like (updatedAt only) changes nothing", async () => {
    edit("a", {});
    await publishNews();
    expect(calls).toHaveLength(1);
    later(1000);
    edit("a", { brief: "Новый абзац" });
    await publishNews();
    await publishNews();
    expect(calls).toHaveLength(2);
    expect(calls[1]).toMatchObject({ method: "editMessageText", body: { chat_id: "@ru", message_id: 101 } });
    expect(calls[1].body.text).toContain("Новый абзац");
  });

  it("takes a hidden post out, and deletes the message when none is left", async () => {
    edit("a", { published: false });
    await publishNews();
    expect(calls[1].method).toBe("editMessageText");
    expect(calls[1].body.text).not.toContain("RU a");
    posts = posts.filter((p) => p.id !== "b");
    later(60_000);
    await publishNews();
    expect(calls[2]).toEqual({ method: "deleteMessage", body: { chat_id: "@ru", message_id: 101 } });
    expect(digests[0].state).toBe("DELETED");
  });

  it("leaves a digest deleted by hand alone", async () => {
    answer = () => fail(400, "Bad Request: message to edit not found");
    edit("a", { brief: "Новый" });
    await publishNews();
    later(RETRY_MS);
    edit("a", { brief: "Ещё" });
    await publishNews();
    expect(calls).toHaveLength(2);
    expect(digests[0].state).toBe("DELETED");
  });

  it("tries a failed edit again later", async () => {
    answer = () => fail(500, "oops");
    edit("a", { brief: "Новый" });
    await publishNews();
    await publishNews();
    expect(calls).toHaveLength(2);
    answer = ok;
    later(RETRY_MS);
    await publishNews();
    expect(calls).toHaveLength(3);
    expect(digests[0].nextAttemptAt).toBeNull();
  });

  it("still follows edits of the old one-post messages", async () => {
    addPost("solo", { insertedAt: new Date(START.getTime() - 1000) });
    rows.push(newRow({ postId: "solo", lang: "ru", chat: "@ru", state: "SENT", messageId: 7, sentAt: new Date(), postUpdatedAt: new Date(0), hash: "x" }));
    await publishNews();
    expect(calls[1]).toMatchObject({ method: "editMessageText", body: { message_id: 7 } });
  });
});
