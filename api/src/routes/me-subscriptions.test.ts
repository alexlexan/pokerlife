// api/src/routes/me-subscriptions.test.ts — GET /me/subscriptions (tab «Подписки»).
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));

import meSubscriptionsRouter from "./me-subscriptions";
import { requireAuth } from "../middleware/auth";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { resetUserCache } from "../lib/users";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";
import { myFollowsSchema } from "../contracts/follows";

process.env.API_JWT_SECRET = "me-subscriptions-test-secret";
const token = jwt.sign({ sub: "g-ms", email: "a@b.c", name: "Ann" }, "me-subscriptions-test-secret", {
  issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE, expiresIn: "1h",
});

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/me", requireAuth, meSubscriptionsRouter); // in the app it sits behind me.ts's requireAuth
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

/** Every query the route makes answers "nothing"; a test overrides what it checks. */
const EMPTY: FakeSpec = {
  "subscription.findMany": [],
  "stream.findMany": [],
  "player.findMany": [],
  "mediaSource.findMany": [],
  "post.groupBy": [],
};

async function call(spec: FakeSpec, auth = true) {
  resetUserCache(); // resolveUser caches the user for a minute; each call scripts its own
  h.db = fakePrisma({ "user.upsert": { id: "u1", role: "USER", bannedAt: null }, ...EMPTY, ...spec });
  const res = await fetch(`${base}/me/subscriptions`, { headers: auth ? { authorization: `Bearer ${token}` } : {} });
  return { status: res.status, body: await res.json() };
}

const live = (o: Record<string, unknown> = {}) => ({ platform: "TWITCH", isLive: false, lastChecked: null, viewerCount: null, lastLiveAt: null, ...o });
const player = (id: string, o: Record<string, unknown> = {}) =>
  ({ id, slug: `p-${id}`, nameEn: `Player ${id}`, nameRu: null, photoUrl: null, totalLive: null, totalEarnings: null, streams: [], ...o });
const stream = (id: string, o: Record<string, unknown> = {}) =>
  ({ id, slug: `s-${id}`, channelName: `Channel ${id}`, avatarUrl: null, active: true, player: null, ...live(), ...o });
const media = (id: string, o: Record<string, unknown> = {}) =>
  ({ id, slug: `m-${id}`, name: `Media ${id}`, avatarUrl: null, tgChannel: null, xHandle: null, ...o });
const sub = (id: string, createdAt: string, o: Record<string, unknown>) =>
  ({ id, notify: true, createdAt: new Date(createdAt), player: null, stream: null, mediaSource: null, ...o });

/** Parses with the contract and checks the body has nothing beyond it. */
const parse = (body: unknown) => {
  const parsed = myFollowsSchema.parse(body);
  expect(parsed).toEqual(body);
  return parsed;
};

describe("GET /me/subscriptions", () => {
  it("my follows as cards: live first, then the newest subscription", async () => {
    const r = await call({
      "subscription.findMany": [
        sub("s3", "2026-12-10T00:00:00Z", { notify: false, mediaSource: media("ms1", { tgChannel: "pokernews" }) }),
        sub("s1", "2026-12-01T00:00:00Z", { player: player("pl1", { nameRu: "Иван Петров", totalLive: 300_000, totalEarnings: 1_800_000 }) }),
        sub("s2", "2026-11-01T00:00:00Z", { stream: stream("st1", { isLive: true, lastChecked: new Date(), viewerCount: 1240 }) }),
      ],
      "post.groupBy": (a: { by: string[] }) =>
        a.by[0] === "playerId"
          ? [{ playerId: "pl1", _max: { createdAt: new Date("2026-12-12T09:00:00Z") } }]
          : [{ mediaSourceId: "ms1", _max: { createdAt: new Date("2026-12-11T09:00:00Z") } }],
    });
    expect(r.status).toBe(200);
    const body = parse(r.body);
    expect(body.items.map((i) => i.id)).toEqual(["s2", "s3", "s1"]);
    expect(body.items[0]).toMatchObject({ kind: "STREAMER", targetId: "st1", href: "/streams/s-st1", live: { viewers: 1240 }, platform: "TWITCH", hasStream: true, notify: true });
    expect(body.items[1]).toMatchObject({ kind: "MEDIA", targetId: "ms1", href: "https://t.me/pokernews", notify: false, lastPostAt: "2026-12-11T09:00:00.000Z" });
    expect(body.items[2]).toMatchObject({
      kind: "PLAYER", targetId: "pl1", nameRu: "Иван Петров", href: "/players/p-pl1", prizeTotal: 1_800_000,
      hasStream: false, live: null, lastPostAt: "2026-12-12T09:00:00.000Z",
    });
  });

  it("a stale live flag reads as offline; the last live time is passed", async () => {
    const r = await call({
      "subscription.findMany": [
        sub("s1", "2026-12-01T00:00:00Z", {
          stream: stream("st1", { isLive: true, lastChecked: new Date(Date.now() - 3_600_000), viewerCount: 5, lastLiveAt: new Date("2026-12-09T20:00:00Z") }),
        }),
      ],
    });
    expect(parse(r.body).items[0]).toMatchObject({ live: null, lastLiveAt: "2026-12-09T20:00:00.000Z" });
  });

  it("a player with a live channel is live, with that channel's platform", async () => {
    const r = await call({
      "subscription.findMany": [
        sub("s1", "2026-12-01T00:00:00Z", {
          player: player("pl1", { streams: [live({ platform: "YOUTUBE" }), live({ isLive: true, lastChecked: new Date(), viewerCount: 50 })] }),
        }),
      ],
    });
    expect(parse(r.body).items[0]).toMatchObject({ kind: "PLAYER", live: { viewers: 50 }, platform: "TWITCH", hasStream: true });
  });

  it("suggestions: live first, nothing I follow, ≤3 of a kind, 5 in all", async () => {
    let playerWhere: unknown;
    const r = await call({
      "subscription.findMany": [sub("s1", "2026-12-01T00:00:00Z", { player: player("pl1") })],
      "stream.findMany": [
        // a followed player's channel: not suggested
        { ...stream("st8", { isLive: true, lastChecked: new Date(), viewerCount: 900 }), player: { ...player("pl1"), isActive: true } },
        { ...stream("st9", { isLive: true, lastChecked: new Date(), viewerCount: 300 }), player: null },
      ],
      "player.findMany": (a: { where: unknown }) => {
        playerWhere = a.where;
        return [player("pl2"), player("pl3"), player("pl4"), player("pl5")];
      },
      "mediaSource.findMany": [media("ms1"), media("ms2")],
    });
    const body = parse(r.body);
    expect(body.suggestions.map((s) => `${s.kind}:${s.targetId}`)).toEqual(["STREAMER:st9", "PLAYER:pl2", "PLAYER:pl3", "PLAYER:pl4", "MEDIA:ms1"]);
    expect(body.suggestions.every((s) => s.id === null && s.notify === false)).toBe(true);
    expect(playerWhere).toEqual({ isActive: true, id: { notIn: ["pl1"] } });
  });

  it("a followed channel that got a player shows as the player; one card per player", async () => {
    const r = await call({
      "subscription.findMany": [
        sub("s3", "2026-12-03T00:00:00Z", { stream: stream("st1", { player: player("pl1") }) }),
        sub("s2", "2026-12-02T00:00:00Z", { stream: stream("st2", { player: player("pl2") }) }),
        sub("s1", "2026-12-01T00:00:00Z", { player: player("pl2") }),
      ],
    });
    const items = parse(r.body).items;
    expect(items.map((i) => `${i.kind}:${i.targetId}:${i.id}`)).toEqual(["PLAYER:pl1:s3", "PLAYER:pl2:s1"]);
  });

  it("an inactive followed channel stays, without a link", async () => {
    const r = await call({
      "subscription.findMany": [sub("s1", "2026-12-01T00:00:00Z", { stream: stream("st1", { active: false }) })],
    });
    expect(parse(r.body).items[0]).toMatchObject({ kind: "STREAMER", targetId: "st1", href: null });
  });

  it("a live channel of an inactive player is not suggested", async () => {
    const r = await call({
      "stream.findMany": [
        { ...stream("st8", { isLive: true, lastChecked: new Date(), viewerCount: 900 }), player: { ...player("pl9"), isActive: false } },
        { ...stream("st7", { isLive: true, lastChecked: new Date(), viewerCount: 800 }), player: { ...player("pl8"), isActive: true } },
      ],
    });
    expect(parse(r.body).suggestions.map((s) => s.targetId)).toEqual(["pl8"]);
  });

  it("same moment → the larger id first (stable order); the query sorts by id too", async () => {
    let orderBy: unknown;
    const r = await call({
      "subscription.findMany": (a: { orderBy: unknown }) => {
        orderBy = a.orderBy;
        return [
          sub("a", "2026-12-01T00:00:00Z", { player: player("pl1") }),
          sub("b", "2026-12-01T00:00:00Z", { player: player("pl2") }),
        ];
      },
    });
    expect(parse(r.body).items.map((i) => i.id)).toEqual(["b", "a"]);
    expect(orderBy).toEqual([{ createdAt: "desc" }, { id: "desc" }]);
  });

  it("no subscriptions: no items, suggestions still there", async () => {
    const r = await call({ "player.findMany": [player("pl2")], "mediaSource.findMany": [media("ms1")] });
    expect(parse(r.body)).toMatchObject({ items: [], suggestions: [{ targetId: "pl2" }, { targetId: "ms1" }] });
  });

  it("needs a token", async () => {
    expect((await call({}, false)).status).toBe(401);
  });
});
