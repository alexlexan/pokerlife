// Contract tests: every public endpoint the web reads is called through its real router (Express, real DTO code)
// over a scripted prisma, and the JSON must match its zod contract exactly — a missing/mistyped field fails the
// parse, an extra one (not in the contract) fails the equality.
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));
// achievement hooks have their own tests
vi.mock("../lib/achievements/on-daily", () => ({ onCheckin: vi.fn(), onQuizPassed: vi.fn(), onCommentCreated: vi.fn() }));
vi.mock("../lib/achievements/recount", () => ({ recount: vi.fn() }));

import playersRouter from "../routes/players";
import postsRouter from "../routes/posts";
import eventsRouter from "../routes/events";
import festivalsRouter from "../routes/festivals";
import streamsRouter from "../routes/streams";
import { commentsRouter, postCommentsRouter } from "../routes/comments";
import learnRouter from "../routes/learn";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";
import {
  commentRow,
  eventRow,
  festivalRow,
  playerRow,
  postRow,
  resultRow,
  streamRow,
  tournamentStreamRow,
  webPostRow,
} from "../../test/contractFixtures";
import { emitContracts } from "./emit";
import { monthRangeUTC } from "../lib/aggregates";
import { likeToggleSchema, postSchema, postStatsSchema, postSummarySchema } from "./posts";
import { monthPlayerSchema, playerDetailSchema, playerFollowersSchema, playerSchema } from "./players";
import { playerResultSchema } from "./common";
import { quizReasonSchema, quizSchema } from "./learn";
import { festivalDetailSchema, festivalResultSchema, festivalSchema } from "./festivals";
import { eventDetailSchema, eventSchema } from "./events";
import { streamDetailSchema, streamSchema } from "./streams";
import { commentDeletedSchema, commentReactResultSchema, commentReportedSchema, commentSchema, commentsPageSchema } from "./comments";
import {
  newsSitemapPostSchema,
  sitemapChunkSchema,
  sitemapFestivalSchema,
  sitemapPlayerSchema,
  sitemapPostSchema,
  sitemapStreamSchema,
} from "./sitemap";

process.env.API_JWT_SECRET = "contract-test-secret";
const token = jwt.sign({ sub: "g1", email: "a@b.c", name: "Ann" }, "contract-test-secret", {
  issuer: API_TOKEN_ISSUER,
  audience: API_TOKEN_AUDIENCE,
  expiresIn: "1h",
});
/** The signed-in user (resolveUser upserts it). */
const userUpsert = { "user.upsert": { id: "u1", role: "USER", bannedAt: null } };

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/players", playersRouter);
  app.use("/posts", postsRouter);
  app.use("/posts", postCommentsRouter);
  app.use("/comments", commentsRouter);
  app.use("/events", eventsRouter);
  app.use("/festivals", festivalsRouter);
  app.use("/streams", streamsRouter);
  app.use("/learn", learnRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

async function call(spec: FakeSpec, path: string, init: RequestInit & { auth?: boolean } = {}) {
  h.db = fakePrisma(spec);
  const res = await fetch(base + path, {
    ...init,
    headers: { "content-type": "application/json", ...(init.auth ? { authorization: `Bearer ${token}` } : {}) },
  });
  const body = await res.json();
  expect(res.status, JSON.stringify(body)).toBeLessThan(300);
  return body;
}

/** The body parses with the contract and nothing is stripped (no field outside the contract). */
function expectContract(schema: z.ZodType, body: unknown) {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new Error(z.prettifyError(parsed.error) + "\n" + JSON.stringify(body, null, 2));
  expect(parsed.data).toEqual(body);
}

const summaryFixtures = { "post.findMany": [postRow(), webPostRow()] };

describe("posts", () => {
  it("GET /posts (both excerpts) and ?lang=en (one)", async () => {
    const all = await call(summaryFixtures, "/posts");
    expectContract(z.array(postSummarySchema), all);
    expect(all[0].excerptEn).toBeNull();
    const en = await call(summaryFixtures, "/posts?lang=en");
    expectContract(z.array(postSummarySchema), en);
    expect(en[1]).not.toHaveProperty("excerptEn");
  });

  it("GET /posts?lang=en leaves out posts that mean nothing without their hidden images (hideEn)", async () => {
    const wheres: { where: Record<string, unknown> }[] = [];
    const spy = { "post.findMany": (a: { where: Record<string, unknown> }) => { wheres.push(a); return [postRow()]; } };
    await call(spy, "/posts?lang=en");
    await call(spy, "/posts?lang=ru");
    await call(spy, "/posts");
    expect(wheres[0].where).toMatchObject({ hideEn: false });
    expect(wheres[1].where).not.toHaveProperty("hideEn");
    expect(wheres[2].where).not.toHaveProperty("hideEn");
  });

  it("GET /posts/:slug anonymous and signed in", async () => {
    const anon = await call({ "post.findFirst": postRow() }, "/posts/big-win");
    expectContract(postSchema, anon);
    for (const k of ["published", "festivalId", "eventId", "sourceUrls", "notionPageId", "tgMessageId", "tgChannelId", "playerId", "mediaSourceId"]) {
      expect(anon).not.toHaveProperty(k);
    }
    const liked = await call(
      { ...userUpsert, "post.findFirst": { ...webPostRow(), likes: [{ id: "l1" }] } },
      "/posts/news",
      { auth: true },
    );
    expectContract(postSchema, liked);
    expect(liked.likedByMe).toBe(true);
  });

  it("GET /posts/stats: fresh counters, never cached; likedByMe only for a signed-in viewer", async () => {
    const rows = [postRow({ id: "p1", likeCount: 5, commentCount: 2 }), postRow({ id: "p2", likeCount: 0, commentCount: 0 })];
    h.db = fakePrisma({ "post.findMany": rows });
    const anonRes = await fetch(base + "/posts/stats?ids=p1,p2");
    expect(anonRes.headers.get("cache-control")).toBe("private, no-store");
    const anon = await anonRes.json();
    expectContract(postStatsSchema, anon);
    expect(anon.stats).toEqual([
      { id: "p1", likeCount: 5, commentsCount: 2, likedByMe: false },
      { id: "p2", likeCount: 0, commentsCount: 0, likedByMe: false },
    ]);
    const mine = await call({ ...userUpsert, "post.findMany": rows, "like.findMany": [{ postId: "p2" }] }, "/posts/stats?ids=p1,p2", { auth: true });
    expectContract(postStatsSchema, mine);
    expect(mine.stats.map((s: { likedByMe: boolean }) => s.likedByMe)).toEqual([false, true]);
    expect(await call({}, "/posts/stats")).toEqual({ stats: [] });
  });

  it("POST /posts/:id/like", async () => {
    const toggled = await call(
      {
        ...userUpsert,
        "post.findFirst": postRow(),
        "like.deleteMany": { count: 0 },
        "like.create": { id: "l1" },
        "post.update": postRow({ likeCount: 6 }),
      },
      "/posts/p1/like",
      { method: "POST", auth: true },
    );
    expectContract(likeToggleSchema, toggled);
  });

  it("GET /posts/sitemap: chunk, news and index", async () => {
    expectContract(z.array(sitemapPostSchema), await call({ "post.findMany": [postRow(), webPostRow()] }, "/posts/sitemap?limit=10"));
    expectContract(
      z.array(newsSitemapPostSchema),
      await call({ "post.findMany": [postRow(), webPostRow()] }, `/posts/sitemap?since=${new Date().toISOString()}`),
    );
    const index = await call(
      {
        $queryRaw: [
          { chunk: 1n, lastId: "p9", lastModified: new Date("2026-11-30T00:00:00.000Z") },
          { chunk: 0n, lastId: "p4", lastModified: new Date("2026-11-29T00:00:00.000Z") },
        ],
      },
      "/posts/sitemap?index=1",
    );
    expectContract(z.array(sitemapChunkSchema), index);
  });
});

describe("players", () => {
  it("GET /players", async () => {
    const body = await call(
      { "player.findMany": [playerRow(), playerRow({ id: "pl2", slug: "x", totalLive: null, totalEarnings: null, titles: null })], $queryRaw: [{ id: "pl1", rank: 1 }] },
      "/players",
    );
    expectContract(z.array(playerSchema), body);
    expect(body.map((p: { rank: number | null }) => p.rank)).toEqual([1, null]);
  });

  it("GET /players/month: this month, the previous month, the all-time fallback", async () => {
    const month = (offset: number) => monthRangeUTC(new Date(), offset).month;
    const leaderSpec = (sums: (args: { where: { date: { gte: Date } } }) => unknown) => ({
      "playerResult.groupBy": sums,
      "player.findMany": [playerRow()],
      "playerResult.findMany": [resultRow({ prizeUsd: 4000 }), resultRow({ id: "r2", prizeUsd: 1000, tournamentName: null })],
    });
    const sum = [{ playerId: "pl1", _sum: { prizeUsd: 5000 }, _count: { _all: 2 } }];
    const isCurrent = (args: { where: { date: { gte: Date } } }) => args.where.date.gte.getTime() === monthRangeUTC().gte.getTime();

    const current = await call(leaderSpec((a) => (isCurrent(a) ? sum : [])), "/players/month");
    expectContract(z.array(monthPlayerSchema), current);
    expect(current[0]).toMatchObject({ period: "current", month: month(0), monthEarnings: 5000, monthCashes: 2 });
    expect(current[0].monthBest).toEqual({ tournament: "Main Event", seriesName: "Merit Poker Classic", position: 1, prizeUsd: 4000 });

    const previous = await call(leaderSpec((a) => (isCurrent(a) ? [] : sum)), "/players/month");
    expectContract(z.array(monthPlayerSchema), previous);
    expect(previous[0]).toMatchObject({ period: "previous", month: month(-1), monthEarnings: 5000, monthCashes: 2 });

    const fallback = await call({ "playerResult.groupBy": [], "player.findFirst": playerRow() }, "/players/month");
    expectContract(z.array(monthPlayerSchema), fallback);
    expect(fallback[0]).toMatchObject({ period: "allTime", month: null, monthEarnings: null, monthBest: null });
  });

  it("GET /players/:slug", async () => {
    const body = await call(
      {
        "player.findUnique": {
          ...playerRow(),
          results: [resultRow(), resultRow({ id: "r2", date: null, prizeUsd: null, currency: "XYZ" })],
          streams: [streamRow(), tournamentStreamRow()],
          _count: { subscriptions: 7 },
        },
        "post.findMany": [postRow(), webPostRow()],
        "post.count": 2,
        "playerResult.count": 3,
        "playerResult.findFirst": resultRow(),
        "playerResult.aggregate": { _sum: { prizeUsd: 250000 } },
        $queryRaw: [{ year: 2026, total: 108000 }],
        "player.count": 11,
      },
      "/players/ivan-petrov",
    );
    expectContract(playerDetailSchema, body);
    for (const k of ["aliases", "region", "isActive", "lastActiveAt", "hmAllTimeRank", "hmCountryRank", "gpiRank", "hendonmobUrl"]) {
      expect(body).not.toHaveProperty(k);
    }
    expect(body.rank).toBe(12);
    expect(body.streams[1].isLive).toBe(false);
  });

  it("GET /players/:slug/followers: a fresh count, never cached", async () => {
    h.db = fakePrisma({ "player.findUnique": { ...playerRow(), _count: { subscriptions: 8 } } });
    const res = await fetch(base + "/players/ivan-petrov/followers");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const body = await res.json();
    expectContract(playerFollowersSchema, body);
    expect(body).toEqual({ followersCount: 8 });
    h.db = fakePrisma({ "player.findUnique": null });
    expect((await fetch(base + "/players/nobody/followers")).status).toBe(404);
  });

  it("GET /players/:slug/results and /players/sitemap", async () => {
    expectContract(
      z.array(playerResultSchema),
      await call({ "player.findUnique": playerRow(), "playerResult.findMany": [resultRow()] }, "/players/ivan-petrov/results"),
    );
    expectContract(z.array(sitemapPlayerSchema), await call({ "player.findMany": [playerRow()] }, "/players/sitemap"));
  });
});

describe("festivals", () => {
  it("GET /festivals: the page and its phases come from SQL, in its order", async () => {
    const body = await call(
      {
        $queryRaw: [{ id: "f2", phase: "UPCOMING" }, { id: "f1", phase: "FINISHED" }],
        "festival.findMany": [festivalRow(), festivalRow({ id: "f2", status: "FINISHED", events: [] })],
      },
      "/festivals?status=UPCOMING",
    );
    expectContract(z.array(festivalSchema), body);
    expect(body.map((f: { id: string; status: string }) => [f.id, f.status])).toEqual([["f2", "UPCOMING"], ["f1", "FINISHED"]]);
    // the October events are long over: derived, not the stored value
    expect(body[1].events.map((e: { status: string }) => e.status)).toEqual(["FINISHED", "FINISHED"]);
    expect(body[1]).toMatchObject({ dayNumber: null, totalDays: 10 });
  });

  it("GET /festivals with an empty page skips the row query", async () => {
    expect(await call({ $queryRaw: [] }, "/festivals")).toEqual([]);
  });

  it("GET /festivals/:slug", async () => {
    const body = await call(
      {
        "festival.findUnique": festivalRow(),
        $queryRaw: [{ id: "r1" }],
        "playerResult.findMany": [resultRow(), resultRow({ id: "r3", eventId: null, event: null })],
        "playerResult.groupBy": [{ eventId: "ev1", _count: { _all: 41 } }],
        "post.findMany": [webPostRow()],
      },
      "/festivals/merit-classic-2026",
    );
    expectContract(festivalDetailSchema, body);
    for (const k of ["tier", "liveCoverage", "hendonmobId"]) expect(body).not.toHaveProperty(k);
    expect(body.status).toBe("FINISHED");
    expect(body.totalDays).toBe(10);
    expect(body.events.map((e: { resultsTotal: number }) => e.resultsTotal)).toEqual([41, 0]);
  });

  it("GET /festivals/:slug/events/:eventSlug/results and /festivals/sitemap", async () => {
    expectContract(
      z.array(festivalResultSchema),
      await call({ "event.findFirst": eventRow(), "playerResult.findMany": [resultRow()] }, "/festivals/merit-classic-2026/events/main-event/results"),
    );
    expectContract(z.array(sitemapFestivalSchema), await call({ "festival.findMany": [festivalRow()] }, "/festivals/sitemap"));
  });
});

describe("events", () => {
  it("GET /events and /events/:slug", async () => {
    const list = await call(
      {
        $queryRaw: [{ id: "ev2", phase: "ONGOING" }, { id: "ev1", phase: "FINISHED" }],
        "event.findMany": [eventRow(), eventRow({ id: "ev2", slug: "x" })],
        "playerResult.findMany": [resultRow()],
      },
      "/events",
    );
    expectContract(z.array(eventSchema), list);
    expect(list.map((e: { id: string; status: string }) => [e.id, e.status])).toEqual([["ev2", "ONGOING"], ["ev1", "FINISHED"]]);
    const detail = await call(
      { "event.findUnique": eventRow({ status: "UPCOMING", startDate: new Date("2026-10-01T12:00:00Z") }) },
      "/events/main-event",
    );
    expectContract(eventDetailSchema, detail);
    expect(detail.status).toBe("FINISHED");
  });
});

describe("streams", () => {
  const list = { "stream.findMany": [streamRow(), tournamentStreamRow()] };

  it("GET /streams and /streams/sitemap", async () => {
    expectContract(z.array(streamSchema), await call(list, "/streams"));
    expectContract(z.array(sitemapStreamSchema), await call(list, "/streams/sitemap"));
  });

  it("GET /streams/:slug linked to a series", async () => {
    const body = await call(
      {
        ...list,
        "stream.findUnique": tournamentStreamRow(),
        "festival.findUnique": festivalRow(),
        "player.findMany": [playerRow()],
        "post.findMany": [webPostRow()],
      },
      "/streams/youtube-merit",
    );
    expectContract(streamDetailSchema, body);
    expect(body.related.festival.eventsCount).toBe(2);
  });

  it("GET /streams/:slug linked to a player", async () => {
    const body = await call(
      { ...list, "stream.findUnique": streamRow(), "player.findUnique": playerRow(), "player.count": 0, "post.findMany": [postRow()] },
      "/streams/twitch-ivan",
    );
    expectContract(streamDetailSchema, body);
    expect(body.id).toBe("s1");
    expect(body.related.player.rank).toBe(1);
  });
});

describe("comments", () => {
  const post = { "post.findFirst": { id: "p1", playerId: "pl1" } };
  const reactions = {
    "commentReaction.groupBy": [{ commentId: "c2", emoji: "❤️", _count: 3 }],
    "commentReaction.findMany": [{ commentId: "c2", emoji: "❤️" }],
  };

  it("GET /posts/:id/comments", async () => {
    const body = await call(
      { ...userUpsert, ...post, "comment.findMany": [commentRow(), commentRow({ id: "c2", userId: "u2", user: { ...commentRow().user, id: "u2", playerId: null } })], "comment.count": 2, ...reactions },
      "/posts/p1/comments",
      { auth: true },
    );
    expectContract(commentsPageSchema, body);
    expect(body.items.map((c: { isMine: boolean; isAuthor: boolean }) => [c.isMine, c.isAuthor])).toEqual([[true, true], [false, false]]);
    expect(body.items[1].reactions).toEqual([{ emoji: "❤️", count: 3, mine: true }]);
  });

  it("POST /posts/:id/comments, DELETE /comments/:id, POST /comments/:id/report and /reactions", async () => {
    const created = await call(
      { ...userUpsert, ...post, "$executeRaw": 1, "comment.count": 0, "comment.create": commentRow(), "post.update": postRow() },
      "/posts/p1/comments",
      { method: "POST", auth: true, body: JSON.stringify({ text: "Nice!" }) },
    );
    expectContract(commentSchema, created);
    expectContract(
      commentDeletedSchema,
      await call({ ...userUpsert, "comment.findUnique": commentRow(), "comment.delete": commentRow(), "post.update": postRow() }, "/comments/c1", {
        method: "DELETE",
        auth: true,
      }),
    );
    expectContract(
      commentReportedSchema,
      await call(
        { ...userUpsert, "comment.findUnique": commentRow({ userId: "u9" }), "commentReport.create": {}, "comment.update": commentRow({ reportCount: 1 }) },
        "/comments/c1/report",
        { method: "POST", auth: true },
      ),
    );
    expectContract(
      commentReactResultSchema,
      await call(
        { ...userUpsert, ...reactions, "comment.findFirst": commentRow({ userId: "u9" }), "commentReaction.createMany": { count: 1 }, $queryRaw: [] },
        "/comments/c2/reactions",
        { method: "POST", auth: true, body: JSON.stringify({ emoji: "❤️", on: true }) },
      ),
    );
  });
});

describe("learn", () => {
  it("GET /learn/quiz: 10 deals, never cached", async () => {
    const body = await call({}, "/learn/quiz");
    expectContract(quizSchema, body);
    expect(body.deals).toHaveLength(10);
  });
  it("GET /learn/quiz?game= for every game", async () => {
    for (const game of ["holdem", "omaha", "short-deck", "razz", "stud", "omaha-hi-lo"]) {
      const body = await call({}, `/learn/quiz?game=${game}`);
      expectContract(quizSchema, body);
      expect(body.game).toBe(game);
    }
  });
  it("\"low\" is a razz best hand and a razz tie, never a high-hand reason", () => {
    expect(quizReasonSchema.safeParse({ kind: "same", category: "low", shared: 2 }).success).toBe(true);
    expect(quizReasonSchema.safeParse({ kind: "category", win: "low", lose: "pair" }).success).toBe(false);
    expect(quizReasonSchema.safeParse({ kind: "board", category: "low" }).success).toBe(false);
    expect(quizReasonSchema.safeParse({
      kind: "rank", category: "low", part: "card", win: "A", lose: "K", pos: 1, shared: 1,
    }).success).toBe(false);
  });
});

describe("generated web types", () => {
  it("web/src/types/contracts.d.ts is up to date (run `npm run contracts`)", () => {
    const file = readFileSync(join(__dirname, "../../../web/src/types/contracts.d.ts"), "utf8");
    expect(file).toBe(emitContracts());
  });
});

describe("emitContracts: arrays", () => {
  it("parenthesizes a nullable object element", () => {
    const out = emitContracts({ X: z.object({ a: z.array(z.object({ b: z.string() }).nullable()) }) });
    expect(out).toMatch(/a: \(\{[\s\S]*\} \| null\)\[\];/);
  });
});
