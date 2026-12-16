// Route tests for POST /feedback, POST /feedback/screenshot and GET /stats/site.
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown, uploads: [] as { key: string; type: string; size: number }[] }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));
vi.mock("../lib/s3", () => ({
  s3Configured: () => process.env.TEST_S3 === "on",
  uploadBuffer: async (buf: Buffer, key: string, type: string) => {
    h.uploads.push({ key, type, size: buf.length });
    return `https://life-ynoig.cdn.europe.novps.app/${key}`;
  },
}));

import feedbackRouter, { feedbackLimiter, screenshotDailyLimiter, screenshotLimiter } from "./feedback";
import statsRouter, { resetSiteStatsCache } from "./stats";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { resetNotionFeedbackWarning } from "../lib/notionFeedback";
import { feedbackCreatedSchema, feedbackScreenshotSchema, siteStatsSchema } from "../contracts/site";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";

process.env.API_JWT_SECRET = "feedback-test-secret";
const token = jwt.sign({ sub: "g-fb", email: "ann@b.c", name: "Ann" }, "feedback-test-secret", {
  issuer: API_TOKEN_ISSUER,
  audience: API_TOKEN_AUDIENCE,
  expiresIn: "1h",
});

let server: Server;
let base: string;
const realFetch = globalThis.fetch;
/** Calls to api.notion.com made by the route (answered here); every other fetch goes to the test server. */
let notionCalls: { url: string; init: RequestInit }[] = [];
let logSpy: ReturnType<typeof vi.spyOn>;

beforeAll(async () => {
  const app = express();
  app.use(express.json({ limit: "1mb" }));
  app.use("/feedback", feedbackRouter);
  app.use("/stats", statsRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

beforeEach(() => {
  feedbackLimiter.reset();
  screenshotLimiter.reset();
  screenshotDailyLimiter.reset();
  resetNotionFeedbackWarning();
  h.uploads = [];
  notionCalls = [];
  vi.stubEnv("NOTION_TOKEN", "");
  vi.stubEnv("NOTION_FEEDBACK_DB_ID", "");
  logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  vi.stubGlobal("fetch", (url: string | URL, init?: RequestInit) => {
    if (String(url).startsWith("https://api.notion.com/")) {
      notionCalls.push({ url: String(url), init: init ?? {} });
      return Promise.resolve(new Response(JSON.stringify({ id: "notion-page-1" }), { status: 200 }));
    }
    return realFetch(url, init);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const row = (data: Record<string, unknown>) => ({
  id: "fb1", status: "NEW", contact: null, name: null, company: null, interest: [], pageUrl: null, userAgent: null,
  viewport: null, screenshotUrl: null, createdAt: new Date("2026-12-02T10:00:00Z"), user: null, ...data,
});

function spec(saved: { data?: Record<string, unknown> }, extra: FakeSpec = {}): FakeSpec {
  return {
    "user.upsert": { id: "u1", role: "USER", bannedAt: null },
    "feedback.create": (args: { data: Record<string, unknown> }) => {
      saved.data = args.data;
      return row({ ...args.data, user: args.data.userId ? { email: "ann@b.c", name: "Ann" } : null });
    },
    "feedback.update": (args: { data: Record<string, unknown> }) => { saved.data = { ...saved.data, ...args.data }; return { id: "fb1" }; },
    ...extra,
  };
}

async function send(body: unknown, opts: { auth?: boolean; ip?: string; db?: FakeSpec } = {}) {
  h.db = fakePrisma(opts.db ?? spec({}));
  const res = await fetch(`${base}/feedback`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-real-ip": opts.ip ?? "1.1.1.1",
      ...(opts.auth ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const flush = () => new Promise((r) => setTimeout(r, 20));

describe("POST /feedback", () => {
  it("saves a bug report with page, browser and viewport; anonymous → no user", async () => {
    const saved: { data?: Record<string, unknown> } = {};
    const r = await send(
      { kind: "BUG", text: "  Кнопка не работает  ", pageUrl: "https://poker-loop.com/ru/players", userAgent: "Mozilla/5.0", viewport: "1440x900", contact: "a@b.c" },
      { db: spec(saved) },
    );
    expect(r.status).toBe(201);
    expect(feedbackCreatedSchema.parse(r.body)).toEqual({ ok: true });
    expect(saved.data).toMatchObject({ kind: "BUG", text: "Кнопка не работает", pageUrl: "https://poker-loop.com/ru/players", viewport: "1440x900", contact: "a@b.c" });
    expect(saved.data).not.toHaveProperty("userId");
  });

  it("a signed-in visitor is attached as the author", async () => {
    const saved: { data?: Record<string, unknown> } = {};
    const r = await send({ kind: "IDEA", text: "Тёмная тема" }, { auth: true, db: spec(saved) });
    expect(r.status).toBe(201);
    expect(saved.data?.userId).toBe("u1");
  });

  it.each([
    [{ kind: "NOPE", text: "x" }, "invalid_body"],
    [{ kind: "BUG", text: "   " }, "empty"],
    [{ kind: "BUG" }, "empty"],
    [{ kind: "BUG", text: "x".repeat(4001) }, "too_long"],
    [{ kind: "BUG", text: "x", contact: "c".repeat(201) }, "invalid_body"],
    [{ kind: "BUG", text: "x", pageUrl: "javascript:alert(1)" }, "invalid_body"],
    [{ kind: "BUG", text: "x", viewport: "huge" }, "invalid_body"],
    [{ kind: "BUG", text: "x", screenshotUrl: "https://evil.example/a.png" }, "invalid_body"],
    [{ kind: "BUG", text: "x", screenshotUrl: "https://life-ynoig.cdn.europe.novps.app/assets/media/a.png" }, "invalid_body"],
    [{ kind: "PARTNER", text: "x", contact: "@me", interest: ["casino"] }, "invalid_body"],
  ])("rejects %j → 400 %s", async (body, code) => {
    const r = await send(body);
    expect(r.status).toBe(400);
    expect(r.body.error).toBe(code);
  });

  it("PARTNER requires a contact; with one it keeps name, company and interests", async () => {
    const none = await send({ kind: "PARTNER", text: "Хотим анонс", name: "Станислав" });
    expect(none.status).toBe(400);
    expect(none.body.error).toBe("contact_required");

    const saved: { data?: Record<string, unknown> } = {};
    const ok = await send(
      { kind: "PARTNER", text: "Хотим анонс", contact: "@baltic_poker", name: "Станислав", company: "Baltic Poker Festival", interest: ["series", "streams", "series"] },
      { db: spec(saved) },
    );
    expect(ok.status).toBe(201);
    expect(saved.data).toMatchObject({ kind: "PARTNER", contact: "@baltic_poker", name: "Станислав", company: "Baltic Poker Festival", interest: ["series", "streams"] });
  });

  it("accepts a screenshot uploaded by /feedback/screenshot", async () => {
    const saved: { data?: Record<string, unknown> } = {};
    const url = "https://life-ynoig.cdn.europe.novps.app/assets/feedback/abc.png";
    expect((await send({ kind: "DATA", text: "Сумма неверная", screenshotUrl: url }, { db: spec(saved) })).status).toBe(201);
    expect(saved.data?.screenshotUrl).toBe(url);
  });

  it("honeypot: a filled `website` answers 201 and saves nothing", async () => {
    const r = await send({ kind: "BUG", text: "buy now", website: "http://spam" }, { db: {} });
    expect(r.status).toBe(201);
    expect(r.body).toEqual({ ok: true });
  });

  it("rate limit: the 6th message from one IP in 10 minutes → 429; another IP still passes", async () => {
    for (let i = 0; i < 5; i++) expect((await send({ kind: "BUG", text: `n${i}` }, { ip: "9.9.9.9" })).status).toBe(201);
    const sixth = await send({ kind: "BUG", text: "n6" }, { ip: "9.9.9.9" });
    expect(sixth.status).toBe(429);
    expect(sixth.body.error).toBe("rate_limited");
    expect((await send({ kind: "BUG", text: "other" }, { ip: "8.8.8.8" })).status).toBe(201);
  });

  it("a rejected (invalid) message does not use up the limit", async () => {
    for (let i = 0; i < 6; i++) expect((await send({ kind: "BUG", text: "" }, { ip: "7.7.7.7" })).status).toBe(400);
    expect((await send({ kind: "BUG", text: "ok" }, { ip: "7.7.7.7" })).status).toBe(201);
  });

  it("Notion not configured: no Notion call, the request still succeeds", async () => {
    expect((await send({ kind: "BUG", text: "a" })).status).toBe(201);
    expect((await send({ kind: "BUG", text: "b" })).status).toBe(201);
    await flush();
    expect(notionCalls).toHaveLength(0);
    expect(logSpy.mock.calls.filter((c) => String(c[0]).includes("NOTION_FEEDBACK_DB_ID"))).toHaveLength(1); // logged once
  });

  it("Notion configured: creates the page and stores its id", async () => {
    vi.stubEnv("NOTION_TOKEN", "secret_t");
    vi.stubEnv("NOTION_FEEDBACK_DB_ID", "db-1");
    const saved: { data?: Record<string, unknown> } = {};
    expect((await send({ kind: "BUG", text: "Сломалось" }, { db: spec(saved), auth: true })).status).toBe(201);
    await flush();
    expect(notionCalls).toHaveLength(1);
    const payload = JSON.parse(String(notionCalls[0].init.body));
    expect(payload.parent).toEqual({ database_id: "db-1" });
    expect(payload.properties["Тип"]).toEqual({ select: { name: "Баг" } });
    expect(payload.properties["Пользователь"].rich_text[0].text.content).toBe("Ann <ann@b.c>");
    expect(saved.data?.notionPageId).toBe("notion-page-1");
  });

  it("Notion failing never fails the request", async () => {
    vi.stubEnv("NOTION_TOKEN", "secret_t");
    vi.stubEnv("NOTION_FEEDBACK_DB_ID", "db-1");
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", (url: string | URL, init?: RequestInit) =>
      String(url).startsWith("https://api.notion.com/") ? Promise.reject(new Error("down")) : realFetch(url, init));
    expect((await send({ kind: "BUG", text: "x" })).status).toBe(201);
    await flush();
    expect(err).toHaveBeenCalled();
  });
});

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32)]);
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP"), Buffer.alloc(20)]);

async function upload(body: Buffer, type = "image/png", ip = "2.2.2.2") {
  const res = await fetch(`${base}/feedback/screenshot`, { method: "POST", headers: { "content-type": type, "x-real-ip": ip }, body });
  return { status: res.status, body: await res.json() };
}

describe("POST /feedback/screenshot", () => {
  beforeEach(() => vi.stubEnv("TEST_S3", "on"));

  it.each([[PNG, "png", "image/png"], [JPG, "jpg", "image/jpeg"], [WEBP, "webp", "image/webp"]] as const)(
    "stores a %s by its bytes under assets/feedback/<sha1>.<ext>",
    async (buf, ext, type) => {
      const r = await upload(buf, "application/octet-stream");
      expect(r.status).toBe(201);
      expect(feedbackScreenshotSchema.parse(r.body)).toEqual(r.body);
      expect(r.body.url).toMatch(new RegExp(`/assets/feedback/[0-9a-f]{40}\\.${ext}$`));
      expect(h.uploads[0]).toMatchObject({ type, size: buf.length });
    },
  );

  it("rejects a non-image (even when labelled image/png) → 415", async () => {
    const r = await upload(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"), "image/png");
    expect(r.status).toBe(415);
    expect(h.uploads).toHaveLength(0);
  });

  it("rejects a GIF → 415", async () => {
    expect((await upload(Buffer.from("GIF89a........"), "image/gif")).status).toBe(415);
  });

  it("rejects an empty body → 400 and a file over 5 MB → 413", async () => {
    expect((await upload(Buffer.alloc(0))).status).toBe(400);
    const big = await upload(Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]));
    expect(big.status).toBe(413);
    expect(big.body.error).toBe("too_large");
  });

  it("uploads not configured → 503", async () => {
    vi.stubEnv("TEST_S3", "off");
    const r = await upload(PNG);
    expect(r.status).toBe(503);
    expect(r.body.error).toBe("uploads_disabled");
  });

  it("rate limit: the 11th upload from one IP in 10 minutes → 429", async () => {
    for (let i = 0; i < 10; i++) expect((await upload(PNG, "image/png", "3.3.3.3")).status).toBe(201);
    expect((await upload(PNG, "image/png", "3.3.3.3")).status).toBe(429);
  });

  it("a random X-Real-IP per request from outside does not reset the limit", async () => {
    const spoofed = (i: number) =>
      fetch(`${base}/feedback/screenshot`, {
        method: "POST",
        headers: { "content-type": "image/png", "x-real-ip": `9.9.9.${i}`, "x-forwarded-for": `9.9.9.${i}, 4.4.4.4` },
        body: PNG,
      });
    for (let i = 0; i < 10; i++) expect((await spoofed(i)).status).toBe(201);
    expect((await spoofed(99)).status).toBe(429);
  });

  it("200 uploads a day from all IPs together → 429", async () => {
    for (let i = 0; i < 200; i++) screenshotDailyLimiter.hit("all");
    expect((await upload(PNG, "image/png", "5.5.5.5")).status).toBe(429);
  });
});

describe("GET /stats/site", () => {
  it("counts players, posts of the last 30 days, festivals and TG channels; cached between calls", async () => {
    resetSiteStatsCache();
    let playerCounts = 0;
    h.db = fakePrisma({
      "player.count": (args?: { where?: unknown }) => { playerCounts++; return args?.where ? 31 : 412; },
      "post.count": 187,
      "festival.count": 64,
      "mediaSource.count": 9,
    });
    const res = await fetch(`${base}/stats/site`);
    expect(res.headers.get("cache-control")).toBe("public, max-age=600");
    const body = await res.json();
    expect(siteStatsSchema.parse(body)).toEqual(body);
    expect(body).toEqual({ players: 412, postsLast30Days: 187, festivals: 64, tgChannels: 40 });
    await fetch(`${base}/stats/site`);
    expect(playerCounts).toBe(2); // second call served from the cache
  });
});

