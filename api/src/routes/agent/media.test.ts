// Route tests for the media library: upsert by url (tags merge), GET filters + ranking, PATCH /agent/media/:id.
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../../lib/prisma", () => ({ get prisma() { return h.db; } }));

import agentRouter from "./index";
import { errorHandler } from "../../middleware/errorHandler";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";
import { Prisma } from "../../generated/prisma/client";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/agent", agentRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));
beforeEach(() => { process.env.AGENT_SECRET = "agent-secret"; });

async function call(spec: FakeSpec, path: string, init: { method?: string; body?: unknown } = {}) {
  h.db = fakePrisma(spec);
  const res = await fetch(base + path, {
    method: init.method ?? "GET",
    headers: { "content-type": "application/json", "x-agent-secret": "agent-secret" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  return { status: res.status, body: await res.json() };
}

const CDN = "https://life-ynoig.cdn.europe.novps.app/assets/library";
const row = (o: Record<string, unknown>) => ({
  id: "m", url: `${CDN}/m.jpg`, sourceUrl: null, credit: null, kind: "PHOTO", playerId: null, festivalId: null,
  tags: [], width: null, height: null, usedInPostIds: [], createdAt: new Date("2026-12-01T00:00:00Z"),
  player: null, festival: null, ...o,
});

describe("POST /agent/media — upsert by url", () => {
  it("a new url creates a row → 201, existed:false", async () => {
    const create = vi.fn((a: { data: Record<string, unknown> }) => ({ id: "m1", ...a.data }));
    const r = await call({ "mediaAsset.findUnique": null, "mediaAsset.create": create }, "/agent/media", {
      method: "POST", body: { url: `${CDN}/a.jpg`, kind: "PHOTO", tags: ["cover"] },
    });
    expect(r).toEqual({ status: 201, body: { id: "m1", url: `${CDN}/a.jpg`, existed: false } });
    expect(create.mock.calls[0][0].data).toMatchObject({ url: `${CDN}/a.jpg`, tags: ["cover"], playerId: null, festivalId: null });
  });

  it("POST twice with the same url updates one row and merges tags", async () => {
    const update = vi.fn((a: { where: { id: string }; data: Record<string, unknown> }) => ({ id: a.where.id, ...a.data }));
    const r = await call({
      "mediaAsset.findUnique": { id: "m1", tags: ["cover"] },
      "mediaAsset.update": update,
      "player.findUnique": { id: "p1" },
    }, "/agent/media", { method: "POST", body: { url: `${CDN}/a.jpg`, kind: "PHOTO", tags: ["portrait", "cover"], playerSlug: "ivan" } });
    expect(r).toEqual({ status: 200, body: { id: "m1", url: `${CDN}/a.jpg`, existed: true } });
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0].where).toEqual({ id: "m1" });
    expect(update.mock.calls[0][0].data).toMatchObject({ tags: ["cover", "portrait"], playerId: "p1" });
    expect(update.mock.calls[0][0].data).not.toHaveProperty("festivalId");
  });

  it("the update path never overwrites usedInPostIds and keeps kind unless sent", async () => {
    const update = vi.fn((a: { where: { id: string }; data: Record<string, unknown> }) => ({ id: a.where.id, url: `${CDN}/a.jpg` }));
    await call({ "mediaAsset.findUnique": { id: "m1", tags: [] }, "mediaAsset.update": update }, "/agent/media", {
      method: "POST", body: { url: `${CDN}/a.jpg`, usedInPostIds: [], tags: ["post"] },
    });
    expect(update.mock.calls[0][0].data).not.toHaveProperty("usedInPostIds");
    expect(update.mock.calls[0][0].data).not.toHaveProperty("kind");
  });

  it("two concurrent creates of one url: the loser's P2002 takes the update path → 200 existed:true", async () => {
    let finds = 0;
    const update = vi.fn((a: { where: { id: string } }) => ({ id: a.where.id, url: `${CDN}/a.jpg` }));
    const r = await call({
      "mediaAsset.findUnique": () => (++finds === 1 ? null : { id: "m1", tags: ["cover"] }),
      "mediaAsset.create": () => { throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed", { code: "P2002", clientVersion: "test" }); },
      "mediaAsset.update": update,
    }, "/agent/media", { method: "POST", body: { url: `${CDN}/a.jpg`, tags: ["post"] } });
    expect(r).toEqual({ status: 200, body: { id: "m1", url: `${CDN}/a.jpg`, existed: true } });
    expect(update.mock.calls[0][0]).toMatchObject({ where: { id: "m1" }, data: { tags: ["cover", "post"] } });
  });

  it("an unknown playerSlug → 400 unknown_ref", async () => {
    const r = await call({ "player.findUnique": null }, "/agent/media", {
      method: "POST", body: { url: `${CDN}/a.jpg`, kind: "PHOTO", playerSlug: "nobody" },
    });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("unknown_ref");
  });
});

describe("GET /agent/media — filters and ranking", () => {
  function listing(rows: unknown[]) {
    const findMany = vi.fn(() => rows);
    return { findMany, spec: { "mediaAsset.findMany": findMany } as FakeSpec };
  }

  it("?kind=GENERATED filters by kind", async () => {
    const { findMany, spec } = listing([]);
    expect((await call(spec, "/agent/media?kind=GENERATED")).status).toBe(200);
    expect(findMany.mock.calls[0][0]).toMatchObject({ where: { kind: "GENERATED" } });
  });

  it("?kind=junk → 400", async () => {
    expect((await call(listing([]).spec, "/agent/media?kind=junk")).status).toBe(400);
  });

  it("?minWidth=1200 drops smaller and unknown-size rows (width >= 1200 excludes null)", async () => {
    const { findMany, spec } = listing([]);
    await call(spec, "/agent/media?minWidth=1200");
    expect(findMany.mock.calls[0][0]).toMatchObject({ where: { width: { gte: 1200 } } });
    expect((await call(spec, "/agent/media?minWidth=big")).status).toBe(400);
    expect((await call(spec, "/agent/media?minWidth=12abc")).status).toBe(400);
    expect((await call(spec, "/agent/media?minWidth=-5")).status).toBe(400);
  });

  it("?noSize=true returns only rows with unknown width", async () => {
    const { findMany, spec } = listing([]);
    await call(spec, "/agent/media?noSize=true");
    expect(findMany.mock.calls[0][0]).toMatchObject({ where: { width: null } });
  });

  it("?unused=true returns only rows with empty usedInPostIds", async () => {
    const { findMany, spec } = listing([]);
    await call(spec, "/agent/media?unused=true");
    expect(findMany.mock.calls[0][0]).toMatchObject({ where: { usedInPostIds: { isEmpty: true } } });
  });

  it("?since=2026-01-01 returns only rows created since then", async () => {
    const { findMany, spec } = listing([]);
    await call(spec, "/agent/media?since=2026-01-01");
    expect(findMany.mock.calls[0][0].where.createdAt).toEqual({ gte: new Date("2026-01-01") });
    expect((await call(spec, "/agent/media?since=yesterday")).status).toBe(400);
    expect((await call(spec, "/agent/media?since=2026-01-01junk")).status).toBe(400);
    expect((await call(spec, "/agent/media?since=2026-02-31")).status).toBe(400);
  });

  it("?url=<url> returns that one row", async () => {
    // the row is unused: the unused query finds it, the used fill-up finds nothing
    const findMany = vi.fn((a: { where: { usedInPostIds?: unknown } }) => (a.where.usedInPostIds ? [row({ id: "m1", url: `${CDN}/a.jpg` })] : []));
    const r = await call({ "mediaAsset.findMany": findMany }, `/agent/media?url=${encodeURIComponent(`${CDN}/a.jpg`)}`);
    expect(findMany.mock.calls[0][0]).toMatchObject({ where: { url: `${CDN}/a.jpg` } });
    expect(r.body).toHaveLength(1);
    expect(r.body[0]).toMatchObject({ id: "m1", usedCount: 0, playerSlug: null, festivalSlug: null });
  });

  it("unused rows come straight from the DB (width desc nulls last, newer); used ones fill up only the rest", async () => {
    const unusedRows = [
      row({ id: "big-new", width: 2000, createdAt: new Date("2026-12-01T00:00:00Z"), player: { slug: "ivan" } }),
      row({ id: "big-old", width: 2000, createdAt: new Date("2026-11-01T00:00:00Z") }),
      row({ id: "nosize", width: null }),
    ];
    const usedRows = [
      row({ id: "used-twice", width: 4000, usedInPostIds: ["p1", "p2"] }),
      row({ id: "used-small", width: 800, usedInPostIds: ["p1"] }),
      row({ id: "used-big", width: 4000, usedInPostIds: ["p1"] }),
    ];
    const findMany = vi.fn((a: { where: { usedInPostIds?: unknown } }) => (a.where.usedInPostIds ? unusedRows : usedRows));
    const r = await call({ "mediaAsset.findMany": findMany }, "/agent/media?limit=5");
    expect(findMany.mock.calls[0][0]).toMatchObject({
      where: { usedInPostIds: { isEmpty: true } }, take: 5,
      orderBy: [{ width: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    });
    expect(findMany.mock.calls[1][0]).toMatchObject({ where: { NOT: { usedInPostIds: { isEmpty: true } } }, take: 6 });
    expect(r.body.map((m: { id: string }) => m.id)).toEqual(["big-new", "big-old", "nosize", "used-big", "used-small"]);
    expect(r.body[0]).toMatchObject({ playerSlug: "ivan", usedCount: 0 });
    expect(r.body[3].usedCount).toBe(1);
  });

  it("enough unused rows (or ?unused=true) → used rows are not queried", async () => {
    const findMany = vi.fn(() => [row({ id: "a", width: 2000 }), row({ id: "b", width: 1500 })]);
    await call({ "mediaAsset.findMany": findMany }, "/agent/media?limit=2");
    expect(findMany).toHaveBeenCalledTimes(1);
    const one = vi.fn(() => [row({ id: "a", width: 2000 })]);
    await call({ "mediaAsset.findMany": one }, "/agent/media?limit=5&unused=true");
    expect(one).toHaveBeenCalledTimes(1);
  });
});

describe("PATCH /agent/media/:id", () => {
  it("sets width/height/tags/playerSlug/festivalSlug", async () => {
    const update = vi.fn((a: { data: Record<string, unknown> }) =>
      row({ id: "m1", ...a.data, player: { slug: "ivan" }, festival: { slug: "ept-prague-2026" } }));
    const r = await call({
      "mediaAsset.findUnique": { id: "m1" },
      "mediaAsset.update": update,
      "player.findUnique": { id: "p1" },
      "festival.findUnique": { id: "f1" },
    }, "/agent/media/m1", {
      method: "PATCH",
      body: { width: 1600, height: 900, tags: ["cover"], credit: "PokerNews", playerSlug: "ivan", festivalSlug: "ept-prague-2026", url: "ignored" },
    });
    expect(r.status).toBe(200);
    expect(update.mock.calls[0][0]).toMatchObject({
      where: { id: "m1" },
      data: { width: 1600, height: 900, tags: ["cover"], credit: "PokerNews", playerId: "p1", festivalId: "f1" },
    });
    expect(update.mock.calls[0][0].data).not.toHaveProperty("url");
    expect(r.body).toMatchObject({ id: "m1", width: 1600, playerSlug: "ivan", festivalSlug: "ept-prague-2026", usedCount: 0 });
  });

  it("a bad width → 400", async () => {
    const r = await call({}, "/agent/media/m1", { method: "PATCH", body: { width: -5 } });
    expect(r.status).toBe(400);
  });

  it("unknown id → 404", async () => {
    const r = await call({ "mediaAsset.findUnique": null }, "/agent/media/nope", { method: "PATCH", body: { width: 100 } });
    expect(r.status).toBe(404);
    expect(r.body.error).toBe("not_found");
  });
});
