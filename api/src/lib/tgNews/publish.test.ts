// Publisher against a small in-memory store: start point, pacing, retries, no duplicates, edits, removals.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as any }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { setBotFetch } from "./bot";
import { GAP_MS, MAX_ATTEMPTS, RETRY_MS, UNAVAILABLE_MS, publishNews, resetNewsState } from "./publish";

const T0 = new Date("2026-12-22T12:00:00Z");
let posts: any[], rows: any[], config: Map<string, string>;
let calls: { method: string; body: any }[];
let answer: (method: string) => Response | Error;

const ok = () => new Response(JSON.stringify({ ok: true, result: { message_id: 100 + calls.length } }));
const fail = (status: number, description: string, parameters?: object) => new Response(JSON.stringify({ ok: false, description, parameters }), { status });
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);
const sent = () => calls.filter((c) => c.method === "sendMessage");
const addPost = (id: string, o: any = {}) =>
  posts.push({
    id, slug: id, title: `RU ${id}`, titleEn: `EN ${id}`, text: "Текст", textEn: "Text", mediaUrls: ["https://cdn/a.jpg"], mediaHiddenEn: [],
    imageCredit: null, origin: "WEB", published: true, hideEn: false, insertedAt: new Date(), updatedAt: new Date(), ...o,
  });
const edit = (id: string, o: any) => Object.assign(posts.find((p) => p.id === id), o, { updatedAt: new Date() });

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
        .sort((a, b) => a.insertedAt - b.insertedAt).map((p) => ({ ...p })),
    },
    channelPost: {
      findFirst: async ({ where }: any) => rows.find((r) => r.lang === where.lang && r.sentAt && r.sentAt > where.sentAt.gt) ?? null,
      findMany: async ({ where }: any) => rows.filter((r) => r.lang === where.lang && (where.postId
        ? where.postId.in.includes(r.postId)
        : r.state === "SENT" && r.messageId != null && r.sentAt >= where.sentAt.gte && (!r.nextAttemptAt || r.nextAttemptAt <= new Date()))).map((r) => ({ ...r })),
      create: async ({ data }: any) => {
        if (rows.some((r) => r.postId === data.postId && r.lang === data.lang)) throw Object.assign(new Error("dup"), { code: "P2002" });
        const r = { id: `r${rows.length}`, state: "SENDING", attempts: 1, messageId: null, nextAttemptAt: null, sentAt: null, hash: null, postUpdatedAt: null, ...data };
        rows.push(r);
        return { id: r.id };
      },
      update: async ({ where, data }: any) => Object.assign(rows.find((r) => r.id === where.id), data),
      updateMany: async ({ where, data }: any) => {
        const m = rows.filter((r) => r.id === where.id && r.state === where.state && r.attempts === where.attempts);
        m.forEach((r) => Object.assign(r, data));
        return { count: m.length };
      },
      delete: async ({ where }: any) => { rows = rows.filter((r) => r.id !== where.id); },
    },
  };
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "1:x");
  vi.stubEnv("TELEGRAM_NEWS_RU", "@ru");
  vi.stubEnv("TELEGRAM_NEWS_EN", "");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  posts = []; rows = []; config = new Map(); calls = [];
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
  addPost("old", { insertedAt: new Date(T0.getTime() - 60_000) });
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
  it("never sends news from before the first run, nor TG posts or hidden ones", async () => {
    addPost("tg", { origin: "TG" });
    addPost("hidden", { published: false });
    await publishNews();
    expect(calls).toEqual([]);
  });

  it("sends the full text with the image as a large preview above it", async () => {
    addPost("a");
    await publishNews();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      method: "sendMessage",
      body: { chat_id: "@ru", parse_mode: "HTML", link_preview_options: { url: "https://cdn/a.jpg", prefer_large_media: true, show_above_text: true } },
    });
    expect(calls[0].body.text).toContain("<b>RU a</b>\n\nТекст");
    expect(rows[0]).toMatchObject({ state: "SENT", messageId: 101 });
  });

  it("sends one post at a time, oldest first, with a gap", async () => {
    addPost("a"); later(1000); addPost("b");
    await publishNews();
    later(GAP_MS - 1000);
    await publishNews();
    expect(sent()).toHaveLength(1);
    later(1000);
    await publishNews();
    await publishNews();
    expect(sent().map((c) => /RU (\w+)/.exec(c.body.text)![1])).toEqual(["a", "b"]);
  });

  it("posts each language to its own channel; EN waits for the translation and skips hideEn", async () => {
    vi.stubEnv("TELEGRAM_NEWS_EN", "@en");
    await publishNews(); // start point of the EN channel
    later(1000);
    addPost("nope", { hideEn: true }); later(1000);
    addPost("a", { textEn: null });
    await publishNews();
    expect(calls.map((c) => c.body.chat_id)).toEqual(["@ru"]);
    edit("a", { textEn: "Text" });
    await publishNews();
    expect(calls[1].body).toMatchObject({ chat_id: "@en" });
    expect(calls[1].body.text).toContain("EN a");
  });

  it("retries an error answered by Telegram, and gives up after MAX_ATTEMPTS", async () => {
    answer = () => fail(400, "Bad Request: something");
    addPost("a");
    for (let i = 0; i < MAX_ATTEMPTS + 3; i++) { await publishNews(); await publishNews(); later(RETRY_MS); }
    expect(sent()).toHaveLength(MAX_ATTEMPTS);
    expect(rows[0].state).toBe("FAILED");
  });

  it("waits as long as a 429 asks", async () => {
    answer = () => fail(429, "Too Many Requests", { retry_after: 900 });
    addPost("a");
    await publishNews();
    answer = ok;
    later(RETRY_MS);
    await publishNews();
    expect(sent()).toHaveLength(1);
    later(900_000);
    await publishNews();
    expect(rows[0].state).toBe("SENT");
  });

  it("does not repeat a send that got no answer", async () => {
    answer = () => Object.assign(new Error("timeout"), { name: "TimeoutError" });
    addPost("a");
    await publishNews();
    answer = ok;
    later(60 * 60_000);
    await publishNews();
    expect(sent()).toHaveLength(1);
  });

  it("repeats a send that never reached Telegram", async () => {
    answer = () => Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } });
    addPost("a");
    await publishNews();
    answer = ok;
    later(RETRY_MS);
    await publishNews();
    expect(rows[0].state).toBe("SENT");
  });

  it("spends no attempts while the bot is not in the channel, and sends once it is", async () => {
    answer = () => fail(403, "Forbidden: bot is not a member of the channel chat");
    addPost("a");
    for (let i = 0; i < MAX_ATTEMPTS + 2; i++) { await publishNews(); await publishNews(); later(UNAVAILABLE_MS); }
    expect(sent()).toHaveLength(MAX_ATTEMPTS + 2); // once per rest period
    expect(rows).toEqual([]);
    answer = ok;
    await publishNews();
    expect(rows[0]).toMatchObject({ state: "SENT", attempts: 1 });
  });

  it("is off without a token or channels", async () => {
    addPost("a");
    vi.stubEnv("TELEGRAM_NEWS_RU", "");
    await publishNews();
    vi.stubEnv("TELEGRAM_NEWS_RU", "@ru");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    await publishNews();
    expect(calls).toEqual([]);
  });
});

describe("after sending", () => {
  beforeEach(async () => {
    addPost("a");
    await publishNews();
    later(60_000);
  });

  it("repeats an edit once; a like (updatedAt only) changes nothing", async () => {
    edit("a", {});
    await publishNews();
    expect(calls).toHaveLength(1);
    later(1000);
    edit("a", { text: "Новый текст" });
    await publishNews();
    await publishNews();
    expect(calls.slice(1)).toMatchObject([{ method: "editMessageText", body: { chat_id: "@ru", message_id: 101 } }]);
    expect(calls[1].body.text).toContain("Новый текст");
  });

  it("removes the message of a hidden or deleted post and never sends it again", async () => {
    edit("a", { published: false });
    await publishNews();
    expect(calls[1]).toEqual({ method: "deleteMessage", body: { chat_id: "@ru", message_id: 101 } });
    edit("a", { published: true });
    later(GAP_MS);
    await publishNews();
    expect(calls).toHaveLength(2);
    expect(rows[0].state).toBe("DELETED");
  });

  it("leaves a message deleted by hand alone", async () => {
    answer = () => fail(400, "Bad Request: message to edit not found");
    edit("a", { text: "Новый текст" });
    await publishNews();
    later(GAP_MS);
    await publishNews();
    expect(calls).toHaveLength(2);
    expect(rows[0].state).toBe("DELETED");
  });

  it("tries a failed edit again later", async () => {
    answer = () => fail(500, "oops");
    edit("a", { text: "Новый текст" });
    await publishNews();
    await publishNews();
    expect(calls).toHaveLength(2);
    answer = ok;
    later(RETRY_MS);
    await publishNews();
    expect(calls).toHaveLength(3);
    expect(rows[0].nextAttemptAt).toBeNull();
  });
});
