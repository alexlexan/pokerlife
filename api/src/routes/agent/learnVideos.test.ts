import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

const h = vi.hoisted(() => ({ db: null as unknown, tags: [] as string[] }));
vi.mock("../../lib/prisma", () => ({ get prisma() { return h.db; } }));
vi.mock("../../lib/revalidate", async (orig) => ({
  ...(await orig<typeof import("../../lib/revalidate")>()),
  revalidateWeb: vi.fn(async (tags: string[]) => { h.tags.push(...tags); }),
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
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/agent/learn-videos`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));
beforeEach(() => { process.env.AGENT_SECRET = "s"; delete process.env.AGENT_ADMIN_SECRET; h.tags = []; });

async function call(spec: FakeSpec, method: string, path = "", body?: unknown) {
  h.db = fakePrisma(spec);
  const res = await fetch(base + path, {
    method, headers: { "content-type": "application/json", "x-agent-secret": "s" }, body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const cdn = (n: string) => `https://life-ynoig.cdn.europe.novps.app/assets/learn/final-table/ru/${n}`;
const input = {
  slug: "final-table", lang: "ru", kind: "TOURNAMENT", title: "Финалка", description: "Текст",
  url1080: cdn("1-1080.mp4"), url720: cdn("1-720.mp4"), posterUrl: cdn("p1.jpg"), durationSec: 600, width: 1920, height: 1080,
};
const stored = { id: "v1", ...input, chapters: [], authorName: null, authorLinks: [], recordedAt: "2026-12-23T00:00:00.000Z", hidden: true, publishedAt: null as Date | null };
type Write = { where?: unknown; data: Record<string, unknown> };
type Query = { where: unknown };
const key = (lang: string) => ({ slug_lang: { slug: "final-table", lang } });

describe("GET", () => {
  it("lists every video, hidden too, with the slugs of its series and players", async () => {
    const { id: _id, width: _w, height: _h, ...columns } = stored;
    const row = { ...columns, links: ["/learn/strategy/positions"] };
    const r = await call({
      "learnVideo.findMany": [
        { ...row, id: "v1", festival: { id: "f1", slug: "wsop" }, players: [{ id: "p1", slug: "ivey" }] },
        { ...row, id: "v2", lang: "en", hidden: false, festival: null, players: [] },
      ],
    }, "GET");
    expect(r).toEqual({
      status: 200,
      body: [
        { ...row, festivalSlug: "wsop", playerSlugs: ["ivey"] },
        { ...row, lang: "en", hidden: false, festivalSlug: null, playerSlugs: [] },
      ],
    });
  });
});

describe("POST", () => {
  it("creates a hidden video with its links", async () => {
    let written: Write | null = null;
    const r = await call({
      "learnVideo.findUnique": null, "festival.findUnique": { id: "f1" }, "player.findMany": [{ id: "p1", slug: "ivey" }],
      "learnVideo.create": (a: Write) => { written = a; return { id: "v1" }; },
    }, "POST", "", { ...input, festivalSlug: "wsop", playerSlugs: ["ivey"] });
    expect(r).toEqual({ status: 201, body: { slug: "final-table", lang: "ru", hidden: true } });
    expect(written!.data).toEqual({ ...input, festivalId: "f1", players: { connect: [{ id: "p1" }] } });
  });
  it("400 without a video file or with a chapter past the end", async () => {
    const { url1080: _a, url720: _b, ...noFiles } = input;
    expect(await call({}, "POST", "", noFiles)).toMatchObject({ status: 400, body: { message: "url1080 or url720 is required" } });
    const late = await call({}, "POST", "", { ...input, chapters: [{ t: 600, title: "x" }] });
    expect(late).toMatchObject({ status: 400, body: { error: "invalid_body", message: expect.stringMatching(/chapters/) } });
  });
  it("409 for a taken slug + language, 400 for an unknown player or series", async () => {
    expect((await call({ "learnVideo.findUnique": { id: "v1" } }, "POST", "", input)).status).toBe(409);
    const player = await call({ "learnVideo.findUnique": null, "player.findMany": [] }, "POST", "", { ...input, playerSlugs: ["nobody"] });
    expect(player).toMatchObject({ status: 400, body: { message: "unknown players: nobody" } });
    const festival = await call({ "learnVideo.findUnique": null, "festival.findUnique": null }, "POST", "", { ...input, festivalSlug: "x" });
    expect(festival).toMatchObject({ status: 400, body: { message: "unknown festival: x" } });
  });
});

describe("PATCH", () => {
  const patch = async (row: unknown, body: unknown, after: unknown[] = []) => {
    let written: Write | null = null;
    const r = await call({
      "learnVideo.findUnique": row, "learnVideo.update": (a: Write) => { written = a; return { id: "v1" }; }, "player.findMany": [],
      "learnVideo.findMany": after,
    }, "PATCH", "/final-table/ru", body);
    return { ...r, data: (written as Write | null)?.data };
  };
  it("the first show sets publishedAt and refreshes the pages; showing again keeps the date", async () => {
    const first = await patch(stored, { hidden: false });
    expect(first.data).toEqual({ hidden: false, publishedAt: expect.any(Date) });
    expect(h.tags).toEqual(["learn-videos", "learn-video:final-table"]);
    const again = await patch({ ...stored, publishedAt: new Date("2026-12-01") }, { hidden: false });
    expect(again.data).toEqual({ hidden: false });
  });
  it("returns the replaced files for deletion", async () => {
    const r = await patch(stored, { url1080: cdn("2-1080.mp4"), posterUrl: cdn("p1.jpg") }, [{ ...stored, url1080: cdn("2-1080.mp4") }]);
    expect(r.body).toEqual({ slug: "final-table", lang: "ru", removed: [cdn("1-1080.mp4")] });
  });
  it("keeps a file that moved to another field", async () => {
    const after = { ...stored, url1080: cdn("2-1080.mp4"), url720: stored.url1080 };
    const r = await patch(stored, { url1080: after.url1080, url720: after.url720 }, [after]);
    expect(r.body).toEqual({ slug: "final-table", lang: "ru", removed: [stored.url720] });
  });
  it("checks the row after the change; [] clears the players", async () => {
    expect((await patch(stored, { url1080: null, url720: null })).status).toBe(400);
    expect((await patch({ ...stored, chapters: [{ t: 500, title: "x" }] }, { durationSec: 400 })).status).toBe(400);
    expect((await patch(stored, { playerSlugs: [] })).data).toEqual({ players: { set: [] } });
  });
  it("changes the video of the path's slug and language", async () => {
    for (const lang of ["ru", "en"]) {
      let found: unknown, written: unknown;
      await call({
        "learnVideo.findUnique": (a: Query) => { found = a.where; return stored; },
        "learnVideo.update": (a: Query) => { written = a.where; return { id: "v1" }; },
      }, "PATCH", `/final-table/${lang}`, { hidden: true });
      expect(found).toEqual(key(lang));
      expect(written).toEqual({ id: "v1" });
    }
  });
  it("author links are checked against the stored name", async () => {
    const authorLinks = ["https://t.me/a"];
    expect((await patch(stored, { authorLinks })).status).toBe(400);
    expect((await patch({ ...stored, authorName: "Автор" }, { authorLinks })).data).toEqual({ authorLinks });
    expect((await patch({ ...stored, authorName: "Автор", authorLinks }, { authorName: null })).status).toBe(400);
  });
  it("festivalSlug null clears the series", async () => {
    expect((await patch(stored, { festivalSlug: null })).data).toEqual({ festivalId: null });
  });
  it("400 when there is nothing to change", async () => {
    const r = await call({}, "PATCH", "/final-table/ru", {});
    expect(r).toEqual({ status: 400, body: { error: "invalid_body", message: "nothing to update" } });
  });
  it("404 for an unknown video", async () => expect((await patch(null, { hidden: true })).status).toBe(404));
  it("404 for an unknown language", async () => {
    expect((await call({}, "PATCH", "/final-table/de", { hidden: true })).status).toBe(404);
    expect((await call({}, "DELETE", "/final-table/de")).status).toBe(404);
  });
});

describe("DELETE", () => {
  const remove = (row: unknown, left: unknown) =>
    call({ "learnVideo.findUnique": row, "learnVideo.delete": { id: "v1" }, "learnVideo.findMany": left }, "DELETE", "/final-table/ru");

  it("deletes the path's video, returns the files it leaves unused and refreshes the pages", async () => {
    let found: unknown, deleted: unknown;
    const r = await call({
      "learnVideo.findUnique": (a: Query) => { found = a.where; return stored; },
      "learnVideo.delete": (a: Query) => { deleted = a.where; return { id: "v1" }; },
      "learnVideo.findMany": () => (deleted ? [] : [stored]),
    }, "DELETE", "/final-table/ru");
    expect(found).toEqual(key("ru"));
    expect(deleted).toEqual({ id: "v1" });
    expect(r).toEqual({ status: 200, body: { slug: "final-table", lang: "ru", removed: [input.url1080, input.url720, input.posterUrl] } });
    expect(h.tags).toEqual(["learn-videos", "learn-video:final-table"]);
  });
  it("a failed lookup of the files fails the whole request and refreshes nothing", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await remove(stored, () => { throw new Error("db down"); });
    log.mockRestore();
    expect(r.status).toBe(500);
    expect(h.tags).toEqual([]);
  });
  it("returns each file once", async () => {
    let query: unknown;
    const r = await remove({ ...stored, url720: stored.url1080 }, (a: { where: unknown }) => { query = a.where; return []; });
    expect(r).toEqual({ status: 200, body: { slug: "final-table", lang: "ru", removed: [input.url1080, input.posterUrl] } });
    const urls = { in: [input.url1080, input.posterUrl] };
    expect(query).toEqual({ OR: [{ url1080: urls }, { url720: urls }, { posterUrl: urls }] });
  });
  it("keeps a cover the other language still uses", async () => {
    const en = { ...stored, id: "v2", lang: "en", url1080: cdn("en-1080.mp4"), url720: null };
    const r = await remove(stored, [en]);
    expect(r.body).toEqual({ slug: "final-table", lang: "ru", removed: [input.url1080, input.url720] });
  });
});
