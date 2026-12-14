// Route tests for POST /posts/:id/comments: limits, duplicates, @-mentions, masked swearing, hidden spam names;
// comment reactions (POST /comments/:id/reactions and `reactions` in GET /posts/:id/comments).
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));
const daily = vi.hoisted(() => ({ onCheckin: vi.fn(), onQuizPassed: vi.fn(), onCommentCreated: vi.fn() }));
vi.mock("../lib/achievements/on-daily", () => daily);
const rc = vi.hoisted(() => ({ recount: vi.fn() }));
vi.mock("../lib/achievements/recount", () => rc);
// one more emoji than the site has, so a non-❤️ reaction can be tested (❤️ stays first = the like)
vi.mock("../lib/comments/reactions", async (orig) => {
  const real = await orig<typeof import("../lib/comments/reactions")>();
  const list = [...real.COMMENT_REACTIONS, "🔥"];
  return { ...real, COMMENT_REACTIONS: list, isCommentEmoji: (x: unknown) => typeof x === "string" && list.includes(x) };
});

import { commentsRouter, postCommentsRouter } from "./comments";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";
import { resetUserCache } from "../lib/users";
import { Prisma } from "../generated/prisma/client";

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
  app.use("/comments", commentsRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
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
    expect(order[0]).toMatch(/FROM "User" WHERE id = \? FOR UPDATE$/); // FOR UPDATE, not NO KEY: the achievements lock it FOR UPDATE later
    expect(order.slice(1)).toEqual(["count", "count", "count"]);
  });
  it("a created comment calls onCommentCreated (in the transaction); a rejected one doesn't", async () => {
    daily.onCommentCreated.mockClear();
    expect((await post(spec([0, 50, 0]).spec, "норм")).status).toBe(429);
    expect(daily.onCommentCreated).not.toHaveBeenCalled();
    expect((await post(spec([0, 0, 0]).spec, "норм")).status).toBe(201);
    expect(daily.onCommentCreated).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ userId: expect.any(String) }));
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

const author = { id: "u9", nickname: null, name: "Bob", avatarUrl: null, image: null, frameId: null, nickStyleId: null, badgeId: null, playerId: null };

async function react(s: FakeSpec, body: unknown, auth = true) {
  resetUserCache();
  h.db = fakePrisma({ "user.upsert": { id: "u1", role: "USER", bannedAt: null }, ...s });
  const res = await fetch(`${base}/comments/c1/reactions`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(auth ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

/** The comment c1 as the database would find it: null when the query's status / post.published do not match. */
function commentWhere(c: { userId: string; status: string; published: boolean } | null) {
  return (a: { where: { id?: string; status?: string; post?: { published?: boolean } } }) =>
    c && a.where.id === "c1"
    && (a.where.status === undefined || a.where.status === c.status)
    && (a.where.post?.published === undefined || a.where.post.published === c.published)
      ? { userId: c.userId }
      : null;
}

/** A visible comment of u9 on a published post, and the reaction table as a list of rows the fake keeps in step. */
function reactionDb(rows: { commentId: string; userId: string; emoji: string }[], extra: FakeSpec = {}): FakeSpec {
  const matches = (w: { commentId?: unknown; userId?: unknown; emoji?: unknown }) => (r: (typeof rows)[number]) =>
    (w.commentId === undefined || (typeof w.commentId === "string" ? r.commentId === w.commentId : (w.commentId as { in: string[] }).in.includes(r.commentId)))
    && (w.userId === undefined || r.userId === w.userId)
    && (w.emoji === undefined || r.emoji === w.emoji);
  return {
    "comment.findFirst": commentWhere({ userId: "u9", status: "VISIBLE", published: true }),
    "commentReaction.deleteMany": (a: { where: Record<string, unknown> }) => {
      const gone = rows.filter(matches(a.where));
      gone.forEach((r) => rows.splice(rows.indexOf(r), 1));
      return { count: gone.length };
    },
    // the primary key (commentId, userId, emoji): skipDuplicates = ON CONFLICT DO NOTHING, as in Postgres
    "commentReaction.createMany": (a: { data: (typeof rows)[number][] }) => {
      const fresh = a.data.filter((d) => !rows.some(matches(d)));
      rows.push(...fresh);
      return { count: fresh.length };
    },
    $queryRaw: [], // lockUsers
    "commentReaction.groupBy": (a: { where: Record<string, unknown> }) => {
      const groups = new Map<string, { commentId: string; emoji: string; _count: number }>();
      for (const r of rows.filter(matches(a.where))) {
        const k = r.commentId + r.emoji;
        groups.set(k, { commentId: r.commentId, emoji: r.emoji, _count: (groups.get(k)?._count ?? 0) + 1 });
      }
      return [...groups.values()];
    },
    "commentReaction.findMany": (a: { where: Record<string, unknown> }) => rows.filter(matches(a.where)),
    ...extra,
  };
}

describe("POST /comments/:id/reactions", () => {
  const ON = { emoji: "❤️", on: true };
  const OFF = { emoji: "❤️", on: false };
  it("on: true puts my ❤️, on: false takes it back", async () => {
    const rows = [{ commentId: "c1", userId: "u2", emoji: "❤️" }];
    const on = await react(reactionDb(rows), ON);
    expect(on).toEqual({ status: 200, body: { reactions: [{ emoji: "❤️", count: 2, mine: true }] } });
    const off = await react(reactionDb(rows), OFF);
    expect(off).toEqual({ status: 200, body: { reactions: [{ emoji: "❤️", count: 1, mine: false }] } });
    rows.length = 0;
    rows.push({ commentId: "c1", userId: "u1", emoji: "❤️" });
    expect((await react(reactionDb(rows), OFF)).body).toEqual({ reactions: [] });
  });
  it("is idempotent: on twice stays on, off twice stays off (two tabs, a retry)", async () => {
    const rows = [{ commentId: "c1", userId: "u2", emoji: "❤️" }];
    await react(reactionDb(rows), ON);
    const again = await react(reactionDb(rows), ON);
    expect(again).toEqual({ status: 200, body: { reactions: [{ emoji: "❤️", count: 2, mine: true }] } });
    await react(reactionDb(rows), OFF);
    const offAgain = await react(reactionDb(rows), OFF);
    expect(offAgain).toEqual({ status: 200, body: { reactions: [{ emoji: "❤️", count: 1, mine: false }] } });
  });
  it("a parallel click already created it (conflict skipped) → the current state, no error", async () => {
    const rows: { commentId: string; userId: string; emoji: string }[] = [];
    const r = await react(reactionDb(rows, {
      "commentReaction.createMany": (a: { data: (typeof rows)[number][] }) => {
        rows.push(...a.data); // the other request's row
        return { count: 0 };
      },
    }), ON);
    expect(r).toEqual({ status: 200, body: { reactions: [{ emoji: "❤️", count: 1, mine: true }] } });
  });
  it("a new ❤️ recounts the author's «Душа компании» after locking both users in id order; a repeat or off doesn't", async () => {
    rc.recount.mockClear();
    const locks: unknown[][] = [];
    const rows: { commentId: string; userId: string; emoji: string }[] = [];
    await react(reactionDb(rows, { $queryRaw: (sql: string, values: unknown[]) => { if (sql.includes("FOR UPDATE")) locks.push(values[0] as unknown[]); return []; } }), ON);
    expect(locks).toEqual([["u1", "u9"]]);
    expect(rc.recount).toHaveBeenCalledTimes(1);
    expect(rc.recount).toHaveBeenCalledWith(expect.anything(), "soul", "u9");
    await react(reactionDb(rows), ON);
    await react(reactionDb(rows), OFF);
    expect(rc.recount).toHaveBeenCalledTimes(1);
  });
  it("another emoji locks only the reactor and doesn't recount the author", async () => {
    rc.recount.mockClear();
    const locks: unknown[][] = [];
    const rows: { commentId: string; userId: string; emoji: string }[] = [];
    const r = await react(reactionDb(rows, { $queryRaw: (sql: string, values: unknown[]) => { if (sql.includes("FOR UPDATE")) locks.push(values[0] as unknown[]); return []; } }), { emoji: "🔥", on: true });
    expect(r.status).toBe(200);
    expect(rows).toEqual([{ commentId: "c1", userId: "u1", emoji: "🔥" }]);
    expect(locks).toEqual([["u1"]]);
    expect(rc.recount).not.toHaveBeenCalled();
  });
  it("the comment was deleted between the check and the write (P2003) → 404", async () => {
    const r = await react(reactionDb([], {
      "commentReaction.createMany": () => {
        throw new Prisma.PrismaClientKnownRequestError("fk", { code: "P2003", clientVersion: "7" });
      },
    }), ON);
    expect(r.status).toBe(404);
    expect(r.body.error).toBe("not_found");
  });
  it("own comment → 403 own_comment", async () => {
    const r = await react(reactionDb([], { "comment.findFirst": commentWhere({ userId: "u1", status: "VISIBLE", published: true }) }), ON);
    expect(r.status).toBe(403);
    expect(r.body.error).toBe("own_comment");
  });
  it("hidden or unknown comment → 404", async () => {
    expect((await react(reactionDb([], { "comment.findFirst": commentWhere({ userId: "u9", status: "HIDDEN", published: true }) }), ON)).status).toBe(404);
    expect((await react(reactionDb([], { "comment.findFirst": commentWhere(null) }), ON)).status).toBe(404);
  });
  it("a comment of an unpublished post → 404, like GET", async () => {
    const r = await react(reactionDb([], { "comment.findFirst": commentWhere({ userId: "u9", status: "VISIBLE", published: false }) }), ON);
    expect(r.status).toBe(404);
    expect(r.body.error).toBe("not_found");
  });
  it("banned → 403 banned", async () => {
    const r = await react(reactionDb([], { "user.upsert": { id: "u1", role: "USER", bannedAt: new Date() } }), ON);
    expect(r.status).toBe(403);
    expect(r.body.error).toBe("banned");
  });
  it("guest → 401", async () => {
    expect((await react(reactionDb([]), ON, false)).status).toBe(401);
  });
  it("an emoji outside the list → 400 bad_emoji", async () => {
    for (const body of [{ emoji: "👍", on: true }, { on: true }, { emoji: ["❤️"], on: true }]) {
      const r = await react(reactionDb([]), body);
      expect(r.status).toBe(400);
      expect(r.body.error).toBe("bad_emoji");
    }
  });
  it("no real boolean `on` (the old toggle body too) → 400 invalid_body", async () => {
    for (const body of [{ emoji: "❤️" }, { emoji: "❤️", on: "false" }, { emoji: "❤️", on: 1 }]) {
      const r = await react(reactionDb([]), body);
      expect(r.status).toBe(400);
      expect(r.body.error).toBe("invalid_body");
    }
  });
});

describe("GET /posts/:id/comments reactions", () => {
  const rows = [
    { commentId: "c1", userId: "u1", emoji: "❤️" },
    { commentId: "c1", userId: "u2", emoji: "❤️" },
  ];
  const comments = [
    { id: "c1", text: "a", createdAt: new Date(), userId: "u9", user: author },
    { id: "c2", text: "b", createdAt: new Date(), userId: "u9", user: author },
  ];
  async function list(auth: boolean) {
    resetUserCache();
    const calls: string[] = [];
    const db = reactionDb(rows, { "post.findFirst": { id: "p1", playerId: null }, "comment.findMany": comments, "comment.count": 2 });
    const groupBy = db["commentReaction.groupBy"] as (a: unknown) => unknown;
    const findMany = db["commentReaction.findMany"] as (a: unknown) => unknown;
    h.db = fakePrisma({
      ...db,
      "user.upsert": { id: "u1", role: "USER", bannedAt: null },
      "commentReaction.groupBy": (a: unknown) => { calls.push(JSON.stringify(a)); return groupBy(a); },
      "commentReaction.findMany": (a: unknown) => { calls.push(JSON.stringify(a)); return findMany(a); },
    });
    const res = await fetch(`${base}/posts/p1/comments`, { headers: auth ? { authorization: `Bearer ${token}` } : {} });
    return { body: await res.json(), calls };
  }
  it("each comment carries its reactions, mine for the viewer; one groupBy + one findMany per page", async () => {
    const { body, calls } = await list(true);
    expect(body.items.map((c: { reactions: unknown }) => c.reactions)).toEqual([[{ emoji: "❤️", count: 2, mine: true }], []]);
    expect(calls.map((c) => JSON.parse(c))).toEqual([
      { by: ["commentId", "emoji"], where: { commentId: { in: ["c1", "c2"] } }, _count: true },
      { where: { userId: "u1", commentId: { in: ["c1", "c2"] } }, select: { commentId: true, emoji: true } },
    ]);
  });
  it("a guest sees the counts, never mine", async () => {
    const { body, calls } = await list(false);
    expect(body.items[0].reactions).toEqual([{ emoji: "❤️", count: 2, mine: false }]);
    expect(calls).toHaveLength(1);
  });
});

describe("POST /posts/:id/comments reactions", () => {
  it("a new comment has no reactions", async () => {
    const r = await post(spec([0, 0, 0]).spec, "норм");
    expect(r.body.reactions).toEqual([]);
  });
});
