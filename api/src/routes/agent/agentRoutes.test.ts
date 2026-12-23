// Route tests for /agent/state, /config and POST /agent/players/:slug/results over a scripted prisma.
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../../lib/prisma", () => ({ get prisma() { return h.db; } }));

import agentRouter from "./index";
import configRouter from "../config";
import festivalsRouter from "../festivals";
import { errorHandler } from "../../middleware/errorHandler";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/agent", agentRouter);
  app.use("/config", configRouter);
  app.use("/festivals", festivalsRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

beforeEach(() => {
  process.env.AGENT_SECRET = "agent-secret";
  process.env.AGENT_EDIT_SECRET = "edit-secret";
  process.env.SYNC_SECRET = "sync-secret";
});

const AGENT = { "x-agent-secret": "agent-secret" };
const EDITOR = { "x-agent-secret": "edit-secret" };
const SYNC = { "x-sync-secret": "sync-secret" };

async function call(spec: FakeSpec, path: string, init: { method?: string; headers: Record<string, string>; body?: unknown }) {
  h.db = fakePrisma(spec);
  const res = await fetch(base + path, {
    method: init.method ?? "GET",
    headers: { "content-type": "application/json", ...init.headers },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  return { status: res.status, body: await res.json() };
}

const stateDb: FakeSpec = {
  "config.findUnique": (a: { where: { key: string } }) => ({ key: a.where.key, value: "v" }),
  "config.upsert": { key: "k", value: "v" },
};
const enc = encodeURIComponent;

describe("/agent/state namespace", () => {
  it.each(["tg_session", "tg_poll_state", "digest:x", "anything", "SCOUT:x", "hook:", "scout:"])("GET/PUT %s → 403 forbidden", async (key) => {
    const get = await call(stateDb, `/agent/state/${enc(key)}`, { headers: AGENT });
    expect(get.status).toBe(403);
    expect(get.body.error).toBe("forbidden");
    const put = await call(stateDb, `/agent/state/${enc(key)}`, { method: "PUT", headers: AGENT, body: { value: "x" } });
    expect(put.status).toBe(403);
    expect(put.body.error).toBe("forbidden");
  });

  it.each([
    "scout:pokernews", "scout:pokernews-ept-prague", "scout:data-hooks", "scout:proofread",
    "newsroom:data-desk-last", "newsroom:weekly-last", "newsroom:lessons-log", "newsroom:last-run", "newsroom:run-progress",
    "hook:ivan-ivanov:123456",
  ])("GET/PUT %s works", async (key) => {
    const get = await call(stateDb, `/agent/state/${enc(key)}`, { headers: AGENT });
    expect(get).toEqual({ status: 200, body: { key, value: "v" } });
    const put = await call(stateDb, `/agent/state/${enc(key)}`, { method: "PUT", headers: AGENT, body: { value: "[]" } });
    expect(put).toEqual({ status: 200, body: { ok: true } });
  });

  it("tg:<channel> reading positions: GET, and PUT only a message id (nr-admin tg position --set)", async () => {
    expect((await call(stateDb, `/agent/state/${enc("tg:somechannel")}`, { headers: AGENT })).status).toBe(200);
    const ok = await call(stateDb, `/agent/state/${enc("tg:somechannel")}`, { method: "PUT", headers: AGENT, body: { value: "1234" } });
    expect(ok.status).toBe(200);
    const bad = await call(stateDb, `/agent/state/${enc("tg:somechannel")}`, { method: "PUT", headers: AGENT, body: { value: "{\"x\":1}" } });
    expect(bad.status).toBe(400);
  });

  it("editor role: its own keys still work, the rest stays 403", async () => {
    expect((await call(stateDb, `/agent/state/${enc("scout:proofread")}`, { headers: EDITOR })).status).toBe(200);
    expect((await call(stateDb, `/agent/state/${enc("newsroom:lessons-log")}`, { method: "PUT", headers: EDITOR, body: { value: "[]" } })).status).toBe(200);
    expect((await call(stateDb, `/agent/state/${enc("scout:pokernews")}`, { headers: EDITOR })).status).toBe(403);
    expect((await call(stateDb, `/agent/state/tg_session`, { headers: EDITOR })).status).toBe(403);
  });
});

describe("/config (parser, SYNC_SECRET) keys", () => {
  it.each(["tg_session", "tg_poll_state", "tg:somechannel"])("GET/PUT %s works", async (key) => {
    expect((await call(stateDb, `/config/${enc(key)}`, { headers: SYNC })).status).toBe(200);
    expect((await call(stateDb, `/config/${enc(key)}`, { method: "PUT", headers: SYNC, body: { value: "1" } })).status).toBe(200);
  });

  it.each(["scout:pokernews", "newsroom:last-run", "newsroom:lessons-log", "other"])("GET/PUT %s → 403", async (key) => {
    const get = await call(stateDb, `/config/${enc(key)}`, { headers: SYNC });
    expect(get.status).toBe(403);
    expect(get.body.error).toBe("forbidden");
    expect((await call(stateDb, `/config/${enc(key)}`, { method: "PUT", headers: SYNC, body: { value: "1" } })).status).toBe(403);
  });
});

describe("POST /agent/players/:slug/results — PATCH semantics", () => {
  type Row = Record<string, unknown>;
  function resultsDb(rows: Row[], writes: { update: Row[]; createMany: Row[] }): FakeSpec {
    return {
      "player.findUnique": { id: "p1" },
      "event.findMany": (a: { where: { slug: { in: string[] } } }) =>
        a.where.slug.in.filter((s) => s === "ept-main").map((slug) => ({ id: "ev1", slug })),
      "playerResult.findMany": (a: { where: { externalId: unknown } }) =>
        a.where.externalId === null ? rows.filter((r) => r.externalId === null) : rows.filter((r) => r.externalId !== null),
      "playerResult.update": (a: { data: Row }) => { writes.update.push(a.data); return {}; },
      "playerResult.createMany": (a: { data: Row[] }) => { writes.createMany.push(...a.data); return { count: a.data.length }; },
    };
  }
  const stored = {
    id: "r1", externalId: "hm-1", source: "HENDONMOB", position: 2, prize: 860, prizeUsd: 1000, currency: "EUR",
    date: new Date("2026-11-29"), tournamentName: "Main Event", online: false, seriesName: "EPT Prague", country: "CZ", eventId: "ev1",
  };

  it("re-sending an existing externalId row without eventSlug/currency/seriesName/country changes nothing", async () => {
    const writes = { update: [] as Row[], createMany: [] as Row[] };
    const r = await call(resultsDb([stored], writes), "/agent/players/p/results", {
      method: "POST", headers: AGENT,
      body: { results: [{ externalId: "hm-1", position: 2, prize: 860, date: "2026-11-29", tournamentName: "Main Event" }] },
    });
    expect(r).toEqual({ status: 200, body: { created: 0, updated: 0 } });
    expect(writes.update).toEqual([]);
  });

  it("a changed prize is written with prizeUsd in the stored currency; other fields untouched", async () => {
    const writes = { update: [] as Row[], createMany: [] as Row[] };
    const r = await call(resultsDb([stored], writes), "/agent/players/p/results", {
      method: "POST", headers: AGENT,
      body: { results: [{ externalId: "hm-1", prize: 1720, tournamentName: "Main Event" }] },
    });
    expect(r.body).toEqual({ created: 0, updated: 1 });
    expect(writes.update).toEqual([{ prize: 1720, prizeUsd: 2000 }]);
  });

  it("adopting a manual row keeps its event link, currency and series", async () => {
    const manual = { ...stored, id: "m1", externalId: null, source: "MANUAL" };
    const writes = { update: [] as Row[], createMany: [] as Row[] };
    const r = await call(resultsDb([manual], writes), "/agent/players/p/results", {
      method: "POST", headers: AGENT,
      body: { results: [{ externalId: "hm-9", position: 2, prize: 860, date: "2026-11-29", tournamentName: "Main" }] },
    });
    expect(r.body).toEqual({ created: 0, updated: 1 });
    expect(writes.update).toHaveLength(1);
    const data = writes.update[0];
    for (const k of ["eventId", "currency", "seriesName", "country", "online"]) expect(k in data).toBe(false);
    expect(data).toMatchObject({ externalId: "hm-9", source: "HENDONMOB", prize: 860, prizeUsd: 1000 });
  });

  it("a new row gets USD by default and its eventId resolved", async () => {
    const writes = { update: [] as Row[], createMany: [] as Row[] };
    await call(resultsDb([], writes), "/agent/players/p/results", {
      method: "POST", headers: AGENT,
      body: { results: [{ externalId: "hm-2", prize: 500, tournamentName: "Side", eventSlug: "ept-main" }] },
    });
    expect(writes.createMany).toEqual([expect.objectContaining({ externalId: "hm-2", currency: "USD", prizeUsd: 500, eventId: "ev1", online: false, playerId: "p1" })]);
  });

  it("an unknown eventSlug is 400, not a silent unlink", async () => {
    const writes = { update: [] as Row[], createMany: [] as Row[] };
    const r = await call(resultsDb([stored], writes), "/agent/players/p/results", {
      method: "POST", headers: AGENT,
      body: { results: [{ externalId: "hm-1", tournamentName: "Main Event", eventSlug: "nope" }] },
    });
    expect(r.status).toBe(400);
    expect(writes.update).toEqual([]);
  });

  it("a valid ISO code missing from the FX table is stored with prizeUsd null", async () => {
    const writes = { update: [] as Row[], createMany: [] as Row[] };
    const r = await call(resultsDb([], writes), "/agent/players/p/results", {
      method: "POST", headers: AGENT,
      body: { results: [{ externalId: "hm-3", prize: 500, currency: " xof ", tournamentName: "Side" }] },
    });
    expect(r.status).toBe(200);
    expect(writes.createMany).toEqual([expect.objectContaining({ externalId: "hm-3", currency: "XOF", prizeUsd: null })]);
  });

  it("a malformed currency is 400", async () => {
    const r = await call(resultsDb([], { update: [], createMany: [] }), "/agent/players/p/results", {
      method: "POST", headers: AGENT, body: { results: [{ tournamentName: "X", currency: "EURO" }] },
    });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/currency/);
  });
});

describe("currency on festival/event writes", () => {
  it("PATCH /agent/festivals/:slug rejects a malformed guaranteeCurrency", async () => {
    const r = await call({}, "/agent/festivals/x", { method: "PATCH", headers: AGENT, body: { guaranteeCurrency: "XY1" } });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/guaranteeCurrency must be a 3-letter ISO currency code/);
  });

  it.each(["+03:00", "UTC+3", "Not/AZone"])("PATCH /agent/festivals/:slug rejects timezone %s (only IANA names: SQL reads offsets inverted)", async (tz) => {
    const r = await call({}, "/agent/festivals/x", { method: "PATCH", headers: AGENT, body: { timezone: tz } });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/timezone/);
  });

  it("PATCH /agent/festivals/:slug stores the canonical zone name (what the SQL fallback matches exactly)", async () => {
    let written: unknown;
    const r = await call({
      "festival.findUnique": { id: "f1" },
      "festival.update": (a: { data: unknown }) => { written = a.data; return { id: "f1" }; },
    }, "/agent/festivals/x", { method: "PATCH", headers: AGENT, body: { timezone: "europe/minsk" } });
    expect(r.status).toBe(200);
    expect(written).toEqual({ timezone: "Europe/Minsk" });
  });

  it("PATCH /agent/festivals/:slug accepts tier CALENDAR (calendar-only series, coverage.md)", async () => {
    let written: unknown;
    const r = await call({
      "festival.findUnique": { id: "f1" },
      "festival.update": (a: { data: unknown }) => { written = a.data; return { id: "f1" }; },
    }, "/agent/festivals/x", { method: "PATCH", headers: AGENT, body: { tier: "CALENDAR" } });
    expect(r.status).toBe(200);
    expect(written).toEqual({ tier: "CALENDAR" });
  });

  it("PATCH /agent/festivals/:slug stores videos as unique YouTube ids, refuses other links", async () => {
    let written: unknown;
    const db = {
      "festival.findUnique": { id: "f1" },
      "festival.update": (a: { data: unknown }) => { written = a.data; return { id: "f1" }; },
    };
    const patch = (videos: string[]) => call(db, "/agent/festivals/x", { method: "PATCH", headers: AGENT, body: { videos } });
    expect((await patch(["https://youtu.be/SnRx2ENI1kg", "InvnaxCQfoA", "SnRx2ENI1kg"])).status).toBe(200);
    expect(written).toEqual({ videos: ["SnRx2ENI1kg", "InvnaxCQfoA"] });
    const bad = await patch(["https://vimeo.com/1"]);
    expect(bad.status).toBe(400);
    expect(bad.body.message).toMatch(/^videos must be YouTube/);
  });

  it("GET /agent/festivals returns the status derived from the dates, not the stored column", async () => {
    const cols = {
      nameEn: "F", nameRu: null, series: null, tier: null, liveCoverage: false, videos: [], sourceUrl: null, hendonmobId: null, coverUrl: null,
      guarantee: null, guaranteeCurrency: null, venue: null, location: null, country: null,
    };
    const r = await call({
      "festival.findMany": [
        { ...cols, slug: "old", timezone: "Europe/Minsk", startDate: new Date("2020-01-01T00:00:00Z"), endDate: new Date("2020-01-05T00:00:00Z"), status: "UPCOMING" },
        { ...cols, slug: "undated", timezone: null, startDate: null, endDate: null, status: "ONGOING" },
      ],
    }, "/agent/festivals", { headers: AGENT });
    expect(r.status).toBe(200);
    expect(r.body.map((f: { slug: string; status: string }) => [f.slug, f.status])).toEqual([["old", "FINISHED"], ["undated", "ONGOING"]]);
  });

  it("POST /agent/festivals: status is optional (derived from the dates)", async () => {
    let created: Record<string, unknown> | undefined;
    const r = await call({
      "festival.findUnique": null,
      "config.findUnique": null,
      "festival.create": (a: { data: Record<string, unknown> }) => { created = a.data; return { id: "f1" }; },
    }, "/agent/festivals", {
      method: "POST", headers: AGENT,
      body: { festival: { slug: "f", nameEn: "F", startDate: "2026-12-03", endDate: "2026-12-10", timezone: "Europe/Minsk" } },
    });
    expect(r.status).toBe(201);
    expect(created).not.toHaveProperty("status");
  });

  it("POST /agent/festivals rejects a malformed event currency", async () => {
    const r = await call({}, "/agent/festivals", {
      method: "POST", headers: AGENT,
      body: { festival: { slug: "f", nameEn: "F" }, events: [{ slug: "e", nameEn: "E", currency: "EURO" }] },
    });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/^events\[0\]\.currency must be a 3-letter ISO currency code/);
  });

  it("PATCH /festivals/:slug (sync secret) rejects an unknown guaranteeCurrency and normalises a known one", async () => {
    const bad = await call({}, "/festivals/x", { method: "PATCH", headers: SYNC, body: { guaranteeCurrency: "dollars" } });
    expect(bad.status).toBe(400);
    let written: unknown;
    const ok = await call({
      "festival.findUnique": { id: "f1" },
      "festival.update": (a: { data: unknown }) => { written = a.data; return { id: "f1" }; },
    }, "/festivals/x", { method: "PATCH", headers: SYNC, body: { guaranteeCurrency: " eur ", guarantee: 1000000 } });
    expect(ok.status).toBe(200);
    expect(written).toEqual({ guaranteeCurrency: "EUR", guarantee: 1000000 });
  });
});

describe("GET /agent/posts?withMedia — the English-version image check of old posts", () => {
  const cdn = "https://life-ynoig.cdn.europe.novps.app";
  const row = (slug: string, mediaUrls: string[], at: string) => ({
    id: `id-${slug}`, slug, origin: "TG", title: null, titleEn: null, textEn: "Day 2 recap", mediaUrls, mediaHiddenEn: [], hideEn: false, createdAt: new Date(at),
  });
  it("posts with images (video-only left out), oldest first from since; next = the cursor of the next page", async () => {
    const seen: { where: unknown; take: number; cursor?: unknown; skip?: number }[] = [];
    const rows = [row("a", [`${cdn}/a.jpg`, `${cdn}/v.mp4`], "2026-12-01T00:00:00.000Z"), row("v", [`${cdn}/v.mp4`], "2026-12-02T00:00:00.000Z")];
    const r = await call({ "post.findMany": (a: { where: unknown; take: number }) => { seen.push(a); return rows; } },
      "/agent/posts?withMedia=true&since=2026-11-30T00:00:00.000Z&limit=2", { headers: AGENT });
    expect(r.status).toBe(200);
    expect(seen[0]).toMatchObject({ where: { published: true, NOT: { mediaUrls: { isEmpty: true } }, createdAt: { gte: new Date("2026-11-30T00:00:00.000Z") } }, take: 2 });
    expect(r.body.posts.map((p: { slug: string }) => p.slug)).toEqual(["a"]);
    expect(r.body.posts[0]).toMatchObject({ images: [`${cdn}/a.jpg`], excerptEn: "Day 2 recap", mediaHiddenEn: [], hideEn: false });
    expect(r.body.posts[0]).not.toHaveProperty("id");
    expect(r.body.next).toBe("id-v");
    await call({ "post.findMany": (a: { where: unknown; take: number; cursor?: unknown; skip?: number }) => { seen.push(a); return []; } },
      "/agent/posts?withMedia=true&cursor=id-v&limit=2", { headers: AGENT });
    // (createdAt, id) order with an id cursor: posts sharing one createdAt never repeat a page
    expect(seen[1]).toMatchObject({ cursor: { id: "id-v" }, skip: 1, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
  });
  it("a short page is the last; a bad since is 400", async () => {
    const r = await call({ "post.findMany": [] }, "/agent/posts?withMedia=true", { headers: AGENT });
    expect(r.body).toEqual({ posts: [], next: null });
    const bad = await call({ "post.findMany": [] }, "/agent/posts?withMedia=true&since=soon", { headers: AGENT });
    expect(bad.status).toBe(400);
  });
});

describe("PATCH /agent/posts/:slug/edit mediaHiddenEn", () => {
  const cdn = "https://life-ynoig.cdn.europe.novps.app";
  const post = { id: "p1", slug: "p1", origin: "TG", title: null, mediaUrls: [`${cdn}/a.jpg`], imageCredit: null, posterUrl: null, mediaHiddenEn: [], hideEn: false,
    player: null, players: [], festival: null };
  it("hides the post's own image on /en; a foreign url is 400", async () => {
    let written: unknown;
    const db = { "post.findUnique": post, "post.update": (a: { data: unknown }) => { written = a.data; return { id: "p1" }; }, "player.findMany": [] };
    const ok = await call(db, "/agent/posts/p1/edit", { method: "PATCH", headers: AGENT, body: { mediaHiddenEn: [`${cdn}/a.jpg`], hideEn: true } });
    expect(ok.status).toBe(200);
    expect(written).toEqual({ mediaHiddenEn: [`${cdn}/a.jpg`], hideEn: true });
    await call({ ...db, "post.findUnique": { ...post, mediaHiddenEn: [`${cdn}/a.jpg`], hideEn: true } }, "/agent/posts/p1/edit", {
      method: "PATCH", headers: AGENT, body: { mediaHiddenEn: [] } });
    expect(written).toEqual({ mediaHiddenEn: [], hideEn: false });
    const bad = await call(db, "/agent/posts/p1/edit", { method: "PATCH", headers: AGENT, body: { mediaHiddenEn: [`${cdn}/b.jpg`] } });
    expect(bad.status).toBe(400);
  });
});

describe("GET /agent/posts?notionPageId — publish's lookup of an already created post", () => {
  it("returns the post made from that Notion page", async () => {
    const seen: unknown[] = [];
    const r = await call({
      "post.findMany": (a: unknown) => { seen.push(a); return [{ slug: "klenin-wins-abc123", published: true, origin: "WEB" }]; },
    }, "/agent/posts?notionPageId=page-1", { headers: AGENT });
    expect(r.status).toBe(200);
    expect(r.body).toEqual([{ slug: "klenin-wins-abc123", published: true, origin: "WEB" }]);
    expect(seen[0]).toMatchObject({ where: { notionPageId: "page-1" } });
  });

  it("an unknown page is an empty list", async () => {
    const r = await call({ "post.findMany": [] }, "/agent/posts?notionPageId=nope", { headers: AGENT });
    expect(r.status).toBe(200);
    expect(r.body).toEqual([]);
  });

  it("without missingEn or notionPageId it is 400", async () => {
    const r = await call({}, "/agent/posts", { headers: AGENT });
    expect(r.status).toBe(400);
  });
});

describe("POST /agent/media — the url must be on our CDN", () => {
  const db = { "mediaAsset.findUnique": null, "mediaAsset.create": { id: "m1", url: "https://life-ynoig.cdn.europe.novps.app/a.jpg" } };
  it.each(["https://evil.example/a.jpg", "javascript:alert(1)", "http://life-ynoig.cdn.europe.novps.app/a.jpg"])("%s → 400", async (url) => {
    const r = await call(db, "/agent/media", { method: "POST", headers: AGENT, body: { url, kind: "PHOTO" } });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/media CDN/);
  });
  it("a CDN url → 201", async () => {
    const r = await call(db, "/agent/media", {
      method: "POST", headers: AGENT, body: { url: "https://life-ynoig.cdn.europe.novps.app/a.jpg", kind: "PHOTO" },
    });
    expect(r.status).toBe(201);
  });
});

describe("/agent/names — the name dictionary", () => {
  const row = (o: Record<string, unknown>) => ({
    ru: "Илья Трифанов", aliases: [], en: "Ilya Trifanov", kind: "COMMENTATOR", source: "transliteration",
    confidence: "TRANSLITERATED", hendonmobId: null, player: null, updatedAt: new Date("2026-12-02T00:00:00Z"), ...o,
  });
  const players = [{ slug: "artem-lasovsky", nameEn: "Artem Lasovskii", nameRu: "Артём Ласовский", aliases: [], hendonmobId: "1" }];

  it("find resolves each ?q from the players base and the dictionary (editor role too)", async () => {
    const r = await call({ "player.findMany": players, "personName.findMany": [row({})] },
      `/agent/names/find?q=${enc("Артем Ласовский")}&q=${enc("Трифанов")}&q=${enc("Серхио Вамос")}`, { headers: EDITOR });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject([
      { query: "Артем Ласовский", found: true, en: "Artem Lasovskii", from: "players", playerSlug: "artem-lasovsky" },
      { query: "Трифанов", found: true, en: "Ilya Trifanov", from: "names", via: "surname", confidence: "transliterated" },
      { query: "Серхио Вамос", found: false },
    ]);
  });

  it("find without q → 400", async () => {
    expect((await call({}, "/agent/names/find", { headers: AGENT })).status).toBe(400);
  });

  it("list --unverified filters transliterated entries, output in lowercase", async () => {
    const seen: unknown[] = [];
    const r = await call({
      "personName.findMany": (a: unknown) => { seen.push(a); return [row({})]; },
      "post.findMany": [{ slug: "tg-post-1" }],
    }, "/agent/names?unverified=true", { headers: AGENT });
    expect(r.status).toBe(200);
    expect(r.body[0]).toMatchObject({ ru: "Илья Трифанов", kind: "commentator", confidence: "transliterated", playerSlug: null, usedIn: ["tg-post-1"] });
    expect(seen[0]).toMatchObject({ where: { confidence: "TRANSLITERATED" } });
  });

  it("add creates a new entry", async () => {
    let created: unknown;
    const r = await call({
      "personName.findUnique": null,
      "personName.create": (a: { data: unknown }) => { created = a.data; return { id: "n1" }; },
    }, "/agent/names", { method: "POST", headers: AGENT, body: { ru: "Илья Трифанов", en: "Ilya Trifanov", kind: "commentator", source: "transliteration", confidence: "transliterated" } });
    expect(r).toEqual({ status: 201, body: { ru: "Илья Трифанов", en: "Ilya Trifanov", confidence: "transliterated", created: true } });
    expect(created).toMatchObject({ ruKey: "илья трифанов", kind: "COMMENTATOR", confidence: "TRANSLITERATED" });
  });

  it("add upgrades a transliterated entry to verified", async () => {
    let updated: unknown;
    const r = await call({
      "player.findUnique": { id: "p1" },
      "personName.findUnique": { id: "n1", en: "Ilya Trifanov", confidence: "TRANSLITERATED", aliases: ["Трифанова"] },
      "personName.update": (a: { data: unknown }) => { updated = a.data; return { id: "n1" }; },
    }, "/agent/names", { method: "POST", headers: EDITOR, body: {
      ru: "Илья Трифанов", en: "Ilia Trifanov", kind: "player", source: "https://pokerdb.thehendonmob.com/player.php?n=9", confidence: "verified", hendonmobId: "9", playerSlug: "x",
    } });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ en: "Ilia Trifanov", upgraded: true, previousEn: "Ilya Trifanov" });
    expect(updated).toMatchObject({ confidence: "VERIFIED", hendonmobId: "9", playerId: "p1", aliases: ["Трифанова"] });
  });

  it("add never downgrades a verified entry", async () => {
    const r = await call({ "personName.findUnique": { id: "n1", en: "Wusden", confidence: "VERIFIED", aliases: [] } }, "/agent/names", {
      method: "POST", headers: AGENT, body: { ru: "Вусден", en: "Vusden", kind: "player", source: "transliteration", confidence: "transliterated" },
    });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ en: "Wusden", kept: true });
  });

  it("a different verified spelling → 409 unless replace", async () => {
    const r = await call({ "personName.findUnique": { id: "n1", en: "Wusden", confidence: "VERIFIED", aliases: [] } }, "/agent/names", {
      method: "POST", headers: AGENT, body: { ru: "Вусден", en: "Woosden", kind: "player", source: "https://x.com/a", confidence: "verified" },
    });
    expect(r.status).toBe(409);
  });

  it("bad body → 400; unknown playerSlug → 400", async () => {
    expect((await call({}, "/agent/names", { method: "POST", headers: AGENT, body: { ru: "Вусден" } })).status).toBe(400);
    const r = await call({ "player.findUnique": null }, "/agent/names", {
      method: "POST", headers: AGENT, body: { ru: "Вусден", en: "Wusden", kind: "player", source: "https://x.com/a", confidence: "verified", playerSlug: "nope" },
    });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/unknown player/);
  });
});

describe("predictions links", () => {
  it("DELETE /agent/festivals/:slug refuses a series that has markets", async () => {
    const r = await call({
      "festival.findUnique": { id: "f1", _count: { posts: 0, events: 2, markets: 1 } },
      "playerResult.count": 0,
    }, "/agent/festivals/x", { method: "DELETE", headers: AGENT });
    expect(r.status).toBe(409);
    expect(r.body.message).toMatch(/1 markets/);
  });

  it("POST /agent/players/merge moves markets and market outcomes to the kept player", async () => {
    const moved: string[] = [];
    const mover = (name: string) => (a: { where: { playerId: string }; data: { playerId: string } }) => {
      moved.push(`${name}:${a.where.playerId}->${a.data.playerId}`);
      return { count: 1 };
    };
    const player = (id: string, slug: string) => ({ id, slug, nameEn: slug, aliases: [] });
    let videoQuery: unknown;
    const spec: FakeSpec = {
      "player.findUnique": (a: { where: { slug: string } }) => (a.where.slug === "keep" ? player("k1", "keep") : player("r1", "gone")),
      "post.updateMany": {}, "postPlayer.findMany": [], "postPlayer.deleteMany": {},
      "playerResult.findMany": [], "playerResult.deleteMany": {}, "playerResult.updateMany": {},
      "subscription.findMany": [], "subscription.deleteMany": {}, "subscription.updateMany": {},
      "story.updateMany": {}, "stream.updateMany": {}, "mediaAsset.updateMany": {},
      "market.updateMany": mover("market"), "marketOutcome.updateMany": mover("outcome"),
      "user.findUnique": null, "player.delete": {}, "player.update": { ...player("k1", "keep"), twitchChannel: null, youtubeChannel: null },
      "stream.findMany": [],
      "learnVideo.findMany": (a: { where: unknown }) => { videoQuery = a.where; return [{ id: "v1" }]; },
      "learnVideo.update": (a: { where: { id: string }; data: { players: { connect: { id: string } } } }) => {
        moved.push(`video:${a.where.id}->${a.data.players.connect.id}`);
        return { id: "v1" };
      },
    };
    const r = await call(spec, "/agent/players/merge", { method: "POST", headers: AGENT, body: { keep: "keep", remove: "gone" } });
    expect(r.status).toBe(200);
    expect(moved).toEqual(["market:r1->k1", "outcome:r1->k1", "video:v1->k1"]);
    expect(videoQuery).toEqual({ players: { some: { id: "r1" } } });
  });
});

describe("/agent/media-sources (xHandle)", () => {
  it("POST creates an X-only media source with a normalized handle", async () => {
    let created: unknown;
    const r = await call({
      "mediaSource.findUnique": null,
      "mediaSource.create": (a: { data: unknown }) => { created = a.data; return { id: "m1" }; },
    }, "/agent/media-sources", { method: "POST", headers: AGENT, body: { slug: "PokerGO", name: "PokerGO", xHandle: "https://x.com/PokerGO" } });
    expect(r.status).toBe(201);
    expect(r.body).toEqual({ slug: "pokergo", created: true });
    expect(created).toEqual({ slug: "pokergo", name: "PokerGO", xHandle: "pokergo" });
  });

  it("POST on an existing slug updates it", async () => {
    let updated: unknown;
    const r = await call({
      "mediaSource.findUnique": { id: "m1" },
      "mediaSource.update": (a: { data: unknown }) => { updated = a.data; return { id: "m1" }; },
    }, "/agent/media-sources", { method: "POST", headers: AGENT, body: { slug: "wsop", xHandle: "@WSOP" } });
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ slug: "wsop", created: false });
    expect(updated).toEqual({ xHandle: "wsop" });
  });

  it("POST: a new source needs a name; a bad handle is a 400", async () => {
    expect((await call({ "mediaSource.findUnique": null }, "/agent/media-sources", { method: "POST", headers: AGENT, body: { slug: "x", xHandle: "x" } })).status).toBe(400);
    expect((await call({ "mediaSource.findUnique": null }, "/agent/media-sources", { method: "POST", headers: AGENT, body: { slug: "x", name: "X", xHandle: "bad handle" } })).status).toBe(400);
    expect((await call({}, "/agent/media-sources", { method: "POST", headers: AGENT, body: { name: "X" } })).status).toBe(400);
  });

  it("PATCH sets xHandle", async () => {
    let updated: unknown;
    const r = await call({
      "mediaSource.findUnique": { id: "m1" },
      "mediaSource.update": (a: { data: unknown }) => { updated = a.data; return { id: "m1" }; },
    }, "/agent/media-sources/wpt", { method: "PATCH", headers: AGENT, body: { xHandle: "WPT" } });
    expect(r.status).toBe(200);
    expect(updated).toEqual({ xHandle: "wpt" });
  });
});

describe("DELETE /agent/media-sources/:slug", () => {
  it("removes the source with its hidden posts and subscriptions", async () => {
    const calls: string[] = [];
    const r = await call({
      "mediaSource.findUnique": { id: "m1", tgChannel: null },
      "post.count": 0,
      "post.deleteMany": (a: { where: { mediaSourceId: string } }) => { calls.push(`posts:${a.where.mediaSourceId}`); return { count: 2 }; },
      "subscription.deleteMany": (a: { where: { mediaSourceId: string } }) => { calls.push(`subs:${a.where.mediaSourceId}`); return { count: 1 }; },
      "mediaSource.delete": (a: { where: { id: string } }) => { calls.push(`source:${a.where.id}`); return {}; },
    }, "/agent/media-sources/x-gone", { method: "DELETE", headers: AGENT });
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ slug: "x-gone", removed: true, posts: 2, subscriptions: 1 });
    expect(calls).toEqual(["posts:m1", "subs:m1", "source:m1"]);
  });

  it("refuses a source with published posts or a TG channel; unknown → 404", async () => {
    const pub = await call({ "mediaSource.findUnique": { id: "m1", tgChannel: null }, "post.count": 3 }, "/agent/media-sources/x", { method: "DELETE", headers: AGENT });
    expect(pub.status).toBe(409);
    expect(pub.body.message).toMatch(/3 published posts/);
    const tg = await call({ "mediaSource.findUnique": { id: "m1", tgChannel: "pokernews" } }, "/agent/media-sources/x", { method: "DELETE", headers: AGENT });
    expect(tg.status).toBe(409);
    expect(tg.body.message).toMatch(/channels remove/);
    expect((await call({ "mediaSource.findUnique": null }, "/agent/media-sources/x", { method: "DELETE", headers: AGENT })).status).toBe(404);
  });
});

describe("PATCH /agent/posts/:slug/edit addPlayerSlugs", () => {
  const postRow = {
    id: "p1", slug: "p1", origin: "WEB", title: "T", mediaUrls: [], imageCredit: null, posterUrl: null, mediaHiddenEn: [], hideEn: false,
    player: null, players: [{ player: { slug: "a" } }], festival: null,
  };
  it("appends with skipDuplicates and never deletes the post's players", async () => {
    const ops: string[] = [];
    let created: unknown;
    const r = await call({
      "post.findUnique": postRow,
      "player.findMany": [{ id: "id-b", slug: "b" }],
      "post.update": postRow,
      "postPlayer.deleteMany": () => { ops.push("deleteMany"); return { count: 0 }; },
      "postPlayer.createMany": (a: unknown) => { ops.push("createMany"); created = a; return { count: 1 }; },
    }, "/agent/posts/p1/edit", { method: "PATCH", headers: AGENT, body: { addPlayerSlugs: ["b"] } });
    expect(r.status).toBe(200);
    expect(ops).toEqual(["createMany"]);
    expect(created).toEqual({ data: [{ postId: "p1", playerId: "id-b" }], skipDuplicates: true });
  });

  it("an unknown player → 400, nothing written", async () => {
    const r = await call({ "post.findUnique": postRow, "player.findMany": [] }, "/agent/posts/p1/edit", {
      method: "PATCH", headers: AGENT, body: { addPlayerSlugs: ["ghost"] },
    });
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/player:ghost/);
  });
});

describe("festival skip list (owner-removed series do not come back)", () => {
  const festival = { slug: "cash-game-festival-batumi-eclipse-2027-03", nameEn: "Batumi Eclipse Poker Days", status: "UPCOMING" };
  it("a new edition of a skipped series → 422 skipped, nothing created", async () => {
    let created = false;
    const r = await call({
      "festival.findUnique": null,
      "config.findUnique": { key: "newsroom:festivals-skip", value: "cash-game-festival-batumi-eclipse" },
      "festival.create": () => { created = true; return {}; },
    }, "/agent/festivals", { method: "POST", headers: AGENT, body: { festival } });
    expect(r.status).toBe(422);
    expect(r.body.error).toBe("skipped");
    expect(created).toBe(false);
  });
  it("a cash-game festival by name → 422", async () => {
    const r = await call({ "festival.findUnique": null, "config.findUnique": null }, "/agent/festivals", {
      method: "POST", headers: AGENT, body: { festival: { slug: "x-2026-12", nameEn: "Cash Game Festival Tbilisi", status: "UPCOMING" } },
    });
    expect(r.status).toBe(422);
  });
  it("remove --skip adds the series stem to the list", async () => {
    let written: unknown;
    const r = await call({
      "festival.findUnique": { id: "f1", _count: { posts: 0, events: 0, markets: 0 } },
      "playerResult.count": 0,
      "event.deleteMany": { count: 0 },
      "festival.delete": {},
      "config.findUnique": { key: "newsroom:festivals-skip", value: "a-series" },
      "config.upsert": (a: { update: { value: string } }) => { written = a.update.value; return {}; },
    }, "/agent/festivals/grand-bellagio-poker-festival-tbilisi-2026-12?skip=true", { method: "DELETE", headers: AGENT });
    expect(r.status).toBe(200);
    expect(written).toBe("a-series,grand-bellagio-poker-festival-tbilisi");
  });
});
