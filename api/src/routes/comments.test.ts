// Route tests for POST /posts/:id/comments: limits, duplicates, @-mentions, masked swearing, hidden spam names.
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));

import { postCommentsRouter } from "./comments";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";

process.env.API_JWT_SECRET = "comments-test-secret";
const token = jwt.sign({ sub: "g-comments", email: "a@b.c", name: "Ann" }, "comments-test-secret", {
  issuer: API_TOKEN_ISSUER,
  audience: API_TOKEN_AUDIENCE,
  expiresIn: "1h",
});

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/posts", postCommentsRouter);
  app.use(errorHandler);
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

/** counts: [last minute, last 24 h, same text in 24 h] — the order the route asks them in. */
function spec(counts: [number, number, number], extra: FakeSpec = {}): { spec: FakeSpec; created: () => unknown } {
  let i = 0;
  let created: unknown = null;
  return {
    created: () => created,
    spec: {
      "user.upsert": { id: "u1", role: "USER", bannedAt: null },
      "$executeRaw": 1,
      "comment.count": () => counts[i++],
      "post.findFirst": { id: "p1", playerId: null },
      "user.findMany": [],
      "player.findMany": [],
      "comment.create": (args: { data: { text: string } }) => {
        created = args.data;
        return { id: "c1", text: args.data.text, createdAt: new Date(), userId: "u1", user: { id: "u1", nickname: null, name: "Ann", avatarUrl: null, image: null, frameId: null, nickStyleId: null, badgeId: null, playerId: null } };
      },
      "post.update": {},
      ...extra,
    },
  };
}

async function post(s: FakeSpec, text: string) {
  h.db = fakePrisma(s);
  const res = await fetch(`${base}/posts/p1/comments`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ text }),
  });
  return { status: res.status, body: await res.json() };
}

describe("POST /posts/:id/comments", () => {
  it("stores the comment with swear words masked", async () => {
    const s = spec([0, 0, 0]);
    const r = await post(s.spec, "это пиздец какой кулер");
    expect(r.status).toBe(201);
    expect(r.body.text).toBe("это п***** какой кулер");
    expect(s.created()).toMatchObject({ text: "это п***** какой кулер" });
  });
  it("counts the limits under a lock on the author's row (parallel posts queue up)", async () => {
    const order: string[] = [];
    const s = spec([0, 0, 0], {
      "$executeRaw": (q: { sql: string; values: unknown[] }) => { order.push(q.sql); return 1; },
    });
    const count = s.spec["comment.count"] as () => number;
    s.spec["comment.count"] = () => { order.push("count"); return count(); };
    expect((await post(s.spec, "норм")).status).toBe(201);
    expect(order[0]).toMatch(/FROM "User" WHERE id = \? FOR UPDATE/);
    expect(order.slice(1)).toEqual(["count", "count", "count"]);
  });
  it("51st comment in a day → 429 daily_limit", async () => {
    const r = await post(spec([0, 50, 0]).spec, "норм");
    expect(r.status).toBe(429);
    expect(r.body.error).toBe("daily_limit");
  });
  it("the same text a third time in a day → 400 duplicate", async () => {
    const r = await post(spec([0, 2, 2]).spec, "Лучший рум!");
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("duplicate");
  });
  it("an unknown Telegram @handle → 400 mention", async () => {
    const r = await post(spec([0, 0, 0]).spec, "пиши @pokerbonus_bot");
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("mention");
  });
  it("a reply to someone from the discussion is fine", async () => {
    const r = await post(spec([0, 0, 0], { "user.findMany": [{ nickname: null, name: "John Smith" }] }).spec, "@John Smith согласен");
    expect(r.status).toBe(201);
  });
  it("a reply to a commenter by their nickname is fine", async () => {
    const r = await post(spec([0, 0, 0], { "user.findMany": [{ nickname: "pokerfox", name: "Иван" }] }).spec, "@pokerfox спасибо");
    expect(r.status).toBe(201);
  });
  it("a reply to a nickname with spaces, Cyrillic or separators is fine (the reply prefill «@Name »)", async () => {
    const commenters = [
      { nickname: "Иван Петров", name: "Ivan" },
      { nickname: "Poker.Fox-7", name: "Ann" },
      { nickname: "Ааааааааааааааааааааааа7", name: null },
      { nickname: "Mike Иванов", name: null },
    ];
    for (const text of ["@Иван Петров спасибо", "@Poker.Fox-7 согласен", "@Ааааааааааааааааааааааа7 да", "@Mike Иванов +1"]) {
      const r = await post(spec([0, 0, 0], { "user.findMany": commenters }).spec, text);
      expect(r.status, text).toBe(201);
    }
  });
  it("tagging a player by nickname is fine", async () => {
    const players = [{ nameEn: "Anatoly Filatov", nameRu: "Анатолий Филатов", aliases: ["Philatov"], tgChannel: null }];
    const r = await post(spec([0, 0, 0], { "player.findMany": players }).spec, "@Philatov красавчик");
    expect(r.status).toBe(201);
  });
  it("a spam display name is not shown", async () => {
    const s = spec([0, 0, 0], {
      "comment.create": { id: "c1", text: "ok", createdAt: new Date(), userId: "u1", user: { id: "u1", nickname: null, name: "Промокод t.me/x", avatarUrl: null, image: null, frameId: null, nickStyleId: null, badgeId: null, playerId: null } },
    });
    const r = await post(s.spec, "ok");
    expect(r.status).toBe(201);
    expect(r.body.user.name).toBe(null);
  });
  it("a nickname replaces the Google name", async () => {
    const s = spec([0, 0, 0], {
      "comment.create": { id: "c1", text: "ok", createdAt: new Date(), userId: "u1", user: { id: "u1", nickname: "pokerfox", name: "Иван", avatarUrl: "https://cdn/a.webp", image: null, frameId: "frame-neon", nickStyleId: null, badgeId: "ocean-crab", playerId: null } },
    });
    const r = await post(s.spec, "ok");
    expect(r.body.user).toEqual({ id: "u1", name: "pokerfox", image: "https://cdn/a.webp", look: { frame: "frame-neon", nick: null, badge: "ocean-crab" } });
  });
});
