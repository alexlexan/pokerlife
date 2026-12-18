// Writes through /agent/posts ask the web to revalidate the pages that show the post (lib/revalidate.ts).
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

const h = vi.hoisted(() => ({ db: null as unknown, revalidateWeb: vi.fn(async (_tags: Iterable<string>) => {}) }));
vi.mock("../../lib/prisma", () => ({ get prisma() { return h.db; } }));
vi.mock("../../lib/revalidate", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../lib/revalidate")>()),
  revalidateWeb: h.revalidateWeb,
}));

import agentRouter from "./index";
import { errorHandler } from "../../middleware/errorHandler";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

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

beforeEach(() => {
  process.env.AGENT_SECRET = "agent-secret";
  h.revalidateWeb.mockClear();
});

async function call(spec: FakeSpec, path: string, method: string, body: unknown) {
  h.db = fakePrisma(spec);
  const res = await fetch(base + path, {
    method,
    headers: { "content-type": "application/json", "x-agent-secret": "agent-secret" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const row = (players: string[], festival: string | null = null) => ({
  id: "p1", slug: "big-win", origin: "WEB", title: "Big win", published: true, mediaUrls: [] as string[], imageCredit: null as string | null, posterUrl: null as string | null, mediaHiddenEn: [] as string[], hideEn: false,
  player: players[0] ? { slug: players[0] } : null,
  players: players.map((slug) => ({ player: { slug } })),
  festival: festival ? { slug: festival } : null,
});
const tagsSent = () => [...(h.revalidateWeb.mock.calls[0]?.[0] ?? [])];

describe("revalidation after /agent/posts writes", () => {
  it("publish (create) revalidates the feeds, the post and its players/festival", async () => {
    const r = await call({
      "post.findFirst": null,
      "post.create": { id: "p1", slug: "big-win" },
      "post.findUnique": row(["ivan"], "wsop"),
    }, "/agent/posts", "POST", { notionPageId: "n1", origin: "WEB", title: "Big win", text: "x", category: "EVENTS" });
    expect(r.status).toBe(201);
    expect(h.revalidateWeb).toHaveBeenCalledTimes(1);
    expect(tagsSent()).toEqual(expect.arrayContaining(["posts", "home", "post:big-win", "player:ivan", "festival:wsop"]));
  });

  it("edit revalidates the players the post had before and after", async () => {
    let reads = 0;
    const r = await call({
      // 1: the existence check, 2: tags before, 3: tags after
      "post.findUnique": () => (++reads <= 2 ? row(["old"]) : row(["new"])),
      "player.findMany": [{ id: "pl-new", slug: "new" }],
      "post.update": {},
      "postPlayer.deleteMany": { count: 1 },
      "postPlayer.createMany": { count: 1 },
    }, "/agent/posts/big-win/edit", "PATCH", { playerSlugs: ["new"] });
    expect(r).toEqual({ status: 200, body: { slug: "big-win", ok: true } });
    expect(tagsSent()).toEqual(expect.arrayContaining(["posts", "home", "post:big-win", "player:old", "player:new"]));
  });

  it("hide (PATCH published:false) revalidates too", async () => {
    const r = await call({ "post.findUnique": row(["ivan"]), "post.update": {} }, "/agent/posts/big-win", "PATCH", { published: false });
    expect(r.status).toBe(200);
    expect(tagsSent()).toEqual(expect.arrayContaining(["posts", "post:big-win", "player:ivan"]));
  });

  it("a rejected write revalidates nothing", async () => {
    const r = await call({ "post.findUnique": null }, "/agent/posts/nope/edit", "PATCH", { title: "x" });
    expect(r.status).toBe(404);
    expect(h.revalidateWeb).not.toHaveBeenCalled();
  });
});

describe("library usage after /agent/posts writes (lib/mediaUsage.ts)", () => {
  const CDN = "https://life-ynoig.cdn.europe.novps.app/assets/library";
  it("publish marks the library assets in mediaUrls as used by the post", async () => {
    const update = vi.fn(() => ({}));
    const findMany = vi.fn(() => [{ id: "a1", usedInPostIds: [] }]);
    const r = await call({
      "post.findFirst": null,
      "post.create": { id: "p1", slug: "big-win" },
      "post.findUnique": row([]),
      "mediaAsset.findMany": findMany,
      "mediaAsset.update": update,
    }, "/agent/posts", "POST", { notionPageId: "n1", origin: "WEB", title: "Big win", text: "x", category: "EVENTS", mediaUrls: [`${CDN}/a.jpg`] });
    expect(r.status).toBe(201);
    await vi.waitFor(() => expect(update).toHaveBeenCalledWith({ where: { id: "a1" }, data: { usedInPostIds: { push: "p1" } } }));
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { url: { in: [`${CDN}/a.jpg`] } } }));
  });

  it("a publish without mediaUrls does not touch the library", async () => {
    const findMany = vi.fn(() => []);
    const r = await call({
      "post.findFirst": null,
      "post.create": { id: "p1", slug: "big-win" },
      "post.findUnique": row([]),
      "mediaAsset.findMany": findMany,
    }, "/agent/posts", "POST", { notionPageId: "n1", origin: "WEB", title: "Big win", text: "x", category: "EVENTS" });
    expect(r.status).toBe(201);
    await new Promise((res) => setTimeout(res, 10));
    expect(findMany).not.toHaveBeenCalled();
  });

  it("edit with mediaUrls on a WEB post stores the new image and moves the library usage", async () => {
    let reads = 0;
    const update = vi.fn(() => ({}));
    const mediaUpdate = vi.fn(() => ({}));
    const findMany = vi.fn(() => [{ id: "new", usedInPostIds: [] }]);
    const executeRaw = vi.fn(() => 1);
    const r = await call({
      "post.findUnique": () => (++reads === 1 ? { ...row([]), mediaUrls: [`${CDN}/old.jpg`] } : row([])),
      "post.update": update,
      "mediaAsset.findMany": findMany,
      "mediaAsset.update": mediaUpdate,
      "$executeRaw": executeRaw,
    }, "/agent/posts/big-win/edit", "PATCH", { mediaUrls: [`${CDN}/new.jpg`], imageCredit: "pokernews.com" });
    expect(r).toEqual({ status: 200, body: { slug: "big-win", ok: true } });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ mediaUrls: [`${CDN}/new.jpg`], imageCredit: "pokernews.com" }) }));
    expect(h.revalidateWeb).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(mediaUpdate).toHaveBeenCalledWith({ where: { id: "new" }, data: { usedInPostIds: { push: "p1" } } }));
    expect(executeRaw).toHaveBeenCalledWith({ sql: expect.stringContaining("array_remove"), values: ["p1", [`${CDN}/old.jpg`], "p1"] });
  });

  it("edit with mediaUrls on a TG post with the channel's own media → 400, nothing written", async () => {
    const update = vi.fn(() => ({}));
    const r = await call({ "post.findUnique": { ...row([]), origin: "TG", mediaUrls: [`${CDN}/tg.jpg`], imageCredit: null }, "post.update": update },
      "/agent/posts/big-win/edit", "PATCH", { mediaUrls: [`${CDN}/new.jpg`], imageCredit: "pokernews.com" });
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.body)).toMatch(/channel's own media/);
    expect(update).not.toHaveBeenCalled();
  });

  it("imageCredit alone on a TG post with the channel's own media → 400", async () => {
    const update = vi.fn(() => ({}));
    const r = await call({ "post.findUnique": { ...row([]), origin: "TG", mediaUrls: [`${CDN}/tg.jpg`], imageCredit: null }, "post.update": update },
      "/agent/posts/big-win/edit", "PATCH", { imageCredit: "x" });
    expect(r.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    ["without media", { mediaUrls: [], imageCredit: null }],
    ["with an image we added earlier (has a credit)", { mediaUrls: [`${CDN}/old.jpg`], imageCredit: "Doop AI" }],
  ])("edit with mediaUrls on a TG post %s → stored with the credit", async (_n, media) => {
    let reads = 0;
    const update = vi.fn(() => ({}));
    const r = await call({
      "post.findUnique": () => (++reads === 1 ? { ...row([]), origin: "TG", ...media } : row([])),
      "post.update": update,
      "mediaAsset.findMany": [],
      "$executeRaw": 0,
    }, "/agent/posts/big-win/edit", "PATCH", { mediaUrls: [`${CDN}/new.jpg`], imageCredit: "WSOP" });
    expect(r).toEqual({ status: 200, body: { slug: "big-win", ok: true } });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ mediaUrls: [`${CDN}/new.jpg`], imageCredit: "WSOP" }) }));
  });

  it.each([
    ["keeps the image we added (has a credit)", "Doop AI", false],
    ["writes [] over channel media (no credit)", null, true],
  ])("a TG republish without media %s", async (_n, credit, written) => {
    const update = vi.fn(() => ({ id: "p1", slug: "tg-1-2" }));
    const existing = { ...row([]), slug: "tg-1-2", origin: "TG", mediaUrls: [`${CDN}/x.jpg`], imageCredit: credit };
    const r = await call({
      "post.findFirst": existing,
      "post.findUnique": existing,
      "post.update": update,
      "mediaAsset.findMany": [],
    }, "/agent/posts", "POST", { notionPageId: "n1", origin: "TG", text: "x", category: "LIFE", mediaUrls: [] });
    expect(r.status).toBe(200);
    const data = (update.mock.calls[0] as unknown as [{ data: Record<string, unknown> }])[0].data;
    expect("mediaUrls" in data).toBe(written);
  });

  it("edit posterUrl on a video-only TG post: stored, channel videos kept, library usage synced", async () => {
    let reads = 0;
    const update = vi.fn(() => ({}));
    const mediaUpdate = vi.fn(() => ({}));
    const r = await call({
      "post.findUnique": () => (++reads === 1 ? { ...row([]), origin: "TG", mediaUrls: [`${CDN}/v.mp4`] } : row([])),
      "post.update": update,
      "mediaAsset.findMany": [{ id: "cover", usedInPostIds: [] }],
      "mediaAsset.update": mediaUpdate,
      "$executeRaw": 0,
    }, "/agent/posts/big-win/edit", "PATCH", { posterUrl: `${CDN}/cover.jpg`, imageCredit: "WSOP" });
    expect(r).toEqual({ status: 200, body: { slug: "big-win", ok: true } });
    const data = (update.mock.calls[0] as unknown as [{ data: Record<string, unknown> }])[0].data;
    expect(data).toMatchObject({ posterUrl: `${CDN}/cover.jpg`, imageCredit: "WSOP" });
    expect("mediaUrls" in data).toBe(false);
    await vi.waitFor(() => expect(mediaUpdate).toHaveBeenCalledWith({ where: { id: "cover" }, data: { usedInPostIds: { push: "p1" } } }));
  });

  it("edit posterUrl on a TG post with a photo → 400", async () => {
    const update = vi.fn(() => ({}));
    const r = await call({ "post.findUnique": { ...row([]), origin: "TG", mediaUrls: [`${CDN}/a.jpg`] }, "post.update": update },
      "/agent/posts/big-win/edit", "PATCH", { posterUrl: `${CDN}/cover.jpg`, imageCredit: "WSOP" });
    expect(r.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it("a TG publish with posterUrl stores it and marks it used", async () => {
    const create = vi.fn(() => ({ id: "p1", slug: "tg-1-2" }));
    const findMany = vi.fn(() => []);
    const r = await call({ "post.findFirst": null, "post.findUnique": () => null, "post.create": create, "mediaAsset.findMany": findMany },
      "/agent/posts", "POST", { notionPageId: "n1", origin: "TG", text: "x", category: "LIFE", tgChannelId: "1", tgMessageId: "2",
        mediaUrls: [`${CDN}/v.mp4`], posterUrl: `${CDN}/cover.jpg`, imageCredit: "WSOP" });
    expect(r.status).toBe(201);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ mediaUrls: [`${CDN}/v.mp4`], posterUrl: `${CDN}/cover.jpg` }) }));
    await vi.waitFor(() => expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { url: { in: [`${CDN}/v.mp4`, `${CDN}/cover.jpg`] } } })));
  });

  it("a TG publish with an added image stores its imageCredit", async () => {
    const create = vi.fn(() => ({ id: "p1", slug: "tg-1-2" }));
    const r = await call({
      "post.findFirst": null,
      "post.findUnique": () => null,
      "post.create": create,
      "mediaAsset.findMany": [],
    }, "/agent/posts", "POST", {
      notionPageId: "n1", origin: "TG", text: "x", category: "LIFE", tgChannelId: "1", tgMessageId: "2",
      mediaUrls: [`${CDN}/cover.jpg`], imageCredit: "WSOP",
    });
    expect(r.status).toBe(201);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ mediaUrls: [`${CDN}/cover.jpg`], imageCredit: "WSOP", origin: "TG" }) }));
  });

  it("edit with mediaUrls but no imageCredit → 400, nothing written", async () => {
    const update = vi.fn(() => ({}));
    const r = await call({ "post.findUnique": row([]), "post.update": update }, "/agent/posts/big-win/edit", "PATCH", { mediaUrls: [`${CDN}/new.jpg`] });
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.body)).toMatch(/imageCredit/);
    expect(update).not.toHaveBeenCalled();
  });

  it("edit with mediaUrls off our CDN → 400", async () => {
    const r = await call({ "post.findUnique": row([]) }, "/agent/posts/big-win/edit", "PATCH", { mediaUrls: ["https://evil.example.com/x.jpg"] });
    expect(r.status).toBe(400);
  });
});
