import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import { z } from "zod";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));

import learnRouter from "./learn";
import { errorHandler } from "../middleware/errorHandler";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";
import { learnVideoCardSchema, learnVideoDetailSchema, sitemapLearnVideoSchema } from "../contracts/learnVideos";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use("/learn", learnRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

async function get(spec: FakeSpec, path: string) {
  h.db = fakePrisma(spec);
  const res = await fetch(base + path);
  return { status: res.status, body: await res.json() };
}

const row = (over: Record<string, unknown> = {}) => ({
  id: "v1", slug: "final-table", lang: "ru", kind: "TOURNAMENT", title: "Финалка", description: "Текст",
  url1080: "https://cdn/1080.mp4", url720: null, posterUrl: "https://cdn/p.jpg", durationSec: 600, width: 1920, height: 1080,
  chapters: [{ t: 0, title: "Начало" }], links: ["/learn/strategy/positions"], authorName: "Автор", authorLinks: ["https://t.me/a"], festival: { id: "f1", slug: "wsop", nameEn: "WSOP", nameRu: null },
  players: [{ id: "p1", slug: "ivey", nameEn: "Phil Ivey", nameRu: "Фил Айви" }], hidden: false,
  publishedAt: new Date("2026-12-23T10:00:00Z"), createdAt: new Date("2026-12-23T09:00:00Z"), updatedAt: new Date("2026-12-23T10:00:00Z"), ...over,
});
type Args = { where: Record<string, unknown>; take?: number };

describe("GET /learn/videos", () => {
  it("visible videos of the language, by contract", async () => {
    let args: Args | null = null;
    const r = await get({ "learnVideo.findMany": (a: Args) => { args = a; return [row()]; } }, "/learn/videos?lang=ru&limit=3");
    expect(r.status).toBe(200);
    expect(z.array(z.strictObject(learnVideoCardSchema.shape)).parse(r.body)).toHaveLength(1);
    expect(args).toMatchObject({ where: { lang: "ru", hidden: false, publishedAt: { not: null } }, take: 3 });
  });
  it.each(["/learn/videos", "/learn/videos?lang=de", "/learn/videos/final-table"])("%s → 400 without a language", async (path) => {
    expect((await get({}, path)).status).toBe(400);
  });
});

describe("GET /learn/videos/:slug", () => {
  it("the video with its languages and related, by contract", async () => {
    const other = [row({ slug: "a", kind: "HAND" }), row({ slug: "b" })];
    const r = await get(
      { "learnVideo.findMany": (a: Args) => (a.where.lang ? other : [row(), row({ lang: "en", title: "Final" })]) },
      "/learn/videos/final-table?lang=ru",
    );
    expect(r.status).toBe(200);
    const v = z.strictObject(learnVideoDetailSchema.shape).parse(r.body);
    expect(v.langs).toEqual(["ru", "en"]);
    expect(v.title).toBe("Финалка");
    expect(v).toMatchObject({ authorName: "Автор", authorLinks: ["https://t.me/a"] });
    expect(v.related.map((x) => x.slug)).toEqual(["b", "a"]);
  });
  it("only in the other language → 404 that names it; nowhere → a plain 404", async () => {
    const elsewhere = await get({ "learnVideo.findMany": [row()] }, "/learn/videos/final-table?lang=en");
    expect(elsewhere).toMatchObject({ status: 404, body: { error: "other_language", details: { langs: ["ru"] } } });
    const none = await get({ "learnVideo.findMany": [] }, "/learn/videos/nope?lang=en");
    expect(none).toMatchObject({ status: 404, body: { error: "not_found" } });
  });
});

it("GET /learn/videos/sitemap, by contract", async () => {
  const r = await get({ "learnVideo.findMany": [row()] }, "/learn/videos/sitemap");
  expect(z.array(z.strictObject(sitemapLearnVideoSchema.shape)).parse(r.body)).toHaveLength(1);
});

type Call = { where: Record<string, unknown>; orderBy?: unknown };
const newest = [{ recordedAt: "desc" }, { publishedAt: "desc" }, { id: "asc" }];

describe("hidden videos never leave the API, newest first", () => {
  it.each([
    ["/learn/videos?lang=ru", [{ lang: "ru" }]],
    ["/learn/videos/sitemap", [{}]],
    ["/learn/videos/final-table?lang=ru", [{ slug: "final-table" }, { lang: "ru", slug: { not: "final-table" } }]],
  ])("%s", async (path, wheres) => {
    const calls: Call[] = [];
    const r = await get({ "learnVideo.findMany": (a: Call) => { calls.push(a); return [row()]; } }, path);
    expect(r.status).toBe(200);
    expect(calls.map((c) => c.where)).toEqual(wheres.map((w) => ({ ...w, hidden: false, publishedAt: { not: null } })));
    expect(calls.at(-1)?.orderBy).toEqual(newest);
  });
});
