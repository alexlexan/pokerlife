// A channel linked to a player (POST re-add / PATCH): its followers move to the player.
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../../lib/prisma", () => ({ get prisma() { return h.db; } }));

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
beforeEach(() => { process.env.AGENT_SECRET = "agent-secret"; process.env.AGENT_EDIT_SECRET = "edit-secret"; });

async function call(spec: FakeSpec, path: string, method: string, body: unknown) {
  h.db = fakePrisma(spec);
  const res = await fetch(base + path, {
    method, headers: { "content-type": "application/json", "x-agent-secret": "agent-secret" }, body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

function spec(followers: string[]) {
  const log: string[] = [];
  const s: FakeSpec = {
    "player.findUnique": { id: "pl1" },
    "stream.findUnique": { id: "st1" },
    "stream.findMany": [{ id: "st1", channelId: "UC1", active: false }],
    "stream.update": { slug: "twitch-fox" },
    "subscription.findMany": followers.map((userId) => ({ userId })),
    "subscription.deleteMany": (a: { where: { streamId: string; userId: { in: string[] } } }) => { log.push(`del:${a.where.streamId}:${a.where.userId.in.join(",")}`); return { count: 0 }; },
    "subscription.updateMany": (a: { where: { streamId: string }; data: unknown }) => { log.push(`move:${a.where.streamId}:${JSON.stringify(a.data)}`); return { count: 0 }; },
  };
  return { s, log };
}

describe("a channel gets a player → its followers follow the player", () => {
  it("PATCH: nobody follows the player yet → rows moved", async () => {
    const { s, log } = spec([]);
    const r = await call(s, "/agent/streams/twitch-fox", "PATCH", { playerSlug: "ivan" });
    expect(r.status).toBe(200);
    expect(log).toEqual(['del:st1:', 'move:st1:{"streamId":null,"playerId":"pl1"}']);
  });

  it("PATCH: a follower of both → the channel row is deleted", async () => {
    const { s, log } = spec(["u1", "u2"]);
    await call(s, "/agent/streams/twitch-fox", "PATCH", { playerSlug: "ivan" });
    expect(log[0]).toBe("del:st1:u1,u2");
  });

  it("PATCH without a player link leaves follows alone", async () => {
    const { s, log } = spec([]);
    await call(s, "/agent/streams/twitch-fox", "PATCH", { lang: "ru" });
    expect(log).toEqual([]);
  });

  it("POST re-add with a player → moved too", async () => {
    const { s, log } = spec(["u1"]);
    const r = await call(s, "/agent/streams", "POST", { url: "https://www.youtube.com/channel/UC1", kind: "PLAYER", playerSlug: "ivan" });
    expect(r.status).toBe(200);
    expect(log).toEqual(["del:st1:u1", 'move:st1:{"streamId":null,"playerId":"pl1"}']);
  });
});
