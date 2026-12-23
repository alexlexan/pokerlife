// The post routes announce a change to IndexNow after the web has dropped its cached pages.
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

const h = vi.hoisted(() => ({ db: null as unknown, calls: [] as string[] }));
vi.mock("../../lib/prisma", () => ({ get prisma() { return h.db; } }));
vi.mock("../../lib/mediaUsage", () => ({ markMediaUsedLater: () => {}, syncMediaUsageLater: () => {} }));
vi.mock("../../lib/revalidate", () => ({
  postPageTags: async () => [],
  revalidateWeb: async () => { await new Promise((r) => setTimeout(r, 10)); h.calls.push("revalidate"); },
}));
vi.mock("../../lib/indexNow", async (original) => ({
  ...(await original<typeof import("../../lib/indexNow")>()),
  pingIndexNow: async (urls: string[]) => { h.calls.push([...new Set(urls)].join(" ")); },
}));

import postsRouter from "./posts";
import { fakePrisma } from "../../../test/fakePrisma";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use(postsRouter);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

let row: Record<string, unknown>;
beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("FRONTEND_URL", "https://poker-loop.com");
  h.calls = [];
  row = {
    id: "p1", slug: "s", published: true, origin: "WEB", title: "Т", text: "Текст", textEn: "Text",
    mediaUrls: [], imageCredit: null, posterUrl: null, mediaHiddenEn: [], hideEn: false,
  };
  const write = (a: { data: Record<string, unknown> }) => (row = { ...row, ...a.data });
  h.db = fakePrisma({ "post.findUnique": () => row, "post.findFirst": null, "post.update": write, "post.create": write });
});
afterEach(() => vi.unstubAllEnvs());

const send = (method: string, path: string, body: unknown) =>
  fetch(base + path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const BOTH = "https://poker-loop.com/ru/posts/s https://poker-loop.com/en/posts/s";

it("edit → both language pages, after the revalidation", async () => {
  expect((await send("PATCH", "/posts/s/edit", { title: "Новый" })).status).toBe(200);
  await vi.waitFor(() => expect(h.calls).toEqual(["revalidate", BOTH]));
});

it("hide → the pages that were public", async () => {
  expect((await send("PATCH", "/posts/s", { published: false })).status).toBe(200);
  await vi.waitFor(() => expect(h.calls).toEqual(["revalidate", BOTH]));
});

it("publish → the new post's pages", async () => {
  const res = await send("POST", "/posts", { notionPageId: "n1", origin: "WEB", title: "Т", text: "Текст", textEn: "Text", category: "LIFE" });
  expect(res.status).toBe(201);
  const { slug } = (await res.json()) as { slug: string };
  await vi.waitFor(() => expect(h.calls).toEqual(["revalidate", BOTH.replaceAll("/s", `/${slug}`)]));
});
