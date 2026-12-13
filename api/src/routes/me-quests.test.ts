// api/src/routes/me-quests.test.ts — GET /me/quests, POST /me/quests/:key/take|drop, POST /me/quests/marks.
import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));
const mk = vi.hoisted(() => ({ applyMarks: vi.fn() }));
vi.mock("../lib/quests/marks", () => mk);
const tk = vi.hoisted(() => ({ setQuestTaken: vi.fn() }));
vi.mock("../lib/quests/take", () => tk);
const bf = vi.hoisted(() => ({ ensureAchievements: vi.fn() }));
vi.mock("../lib/achievements/backfill", () => bf);

import meQuestsRouter, { marksLimiter, toggleLimiter } from "./me-quests";
import { requireAuth } from "../middleware/auth";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { resetUserCache } from "../lib/users";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";
import { myQuestsSchema, questMarksResultSchema, questToggleSchema } from "../contracts/quests";

process.env.API_JWT_SECRET = "me-quests-test-secret";
const token = jwt.sign({ sub: "g-mq", email: "a@b.c", name: "Ann" }, "me-quests-test-secret", {
  issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE, expiresIn: "1h",
});

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/me", requireAuth, meQuestsRouter); // in the app it sits behind me.ts's requireAuth
  app.use(errorHandler);
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));
beforeEach(() => {
  marksLimiter.reset();
  toggleLimiter.reset();
  mk.applyMarks.mockReset();
  tk.setQuestTaken.mockReset();
  bf.ensureAchievements.mockReset();
  bf.ensureAchievements.mockResolvedValue(false);
});

async function call(method: string, path: string, body?: unknown, spec: FakeSpec = {}, auth = true) {
  resetUserCache();
  h.db = fakePrisma({ "user.upsert": { id: "u1", role: "USER", bannedAt: null }, ...spec });
  const res = await fetch(base + path, {
    method,
    headers: { ...(auth ? { authorization: `Bearer ${token}` } : {}), ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

const mskToday = () => Number(new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10).replaceAll("-", ""));
const row = (x: Record<string, unknown> = {}) =>
  ({ key: "reader", progress: 0, current: 0, tier: 0, tierAt: null, takenAt: null, markDay: 0, markCount: 0, ...x });

describe("GET /me/quests", () => {
  it("my taken quests with the next target, today's marks and the daily cap", async () => {
    const r = await call("GET", "/me/quests", undefined, { "userAchievement.findMany": [
      { key: "reader", progress: 12, tier: 0, markDay: mskToday(), markCount: 7 },
      { key: "viewer", progress: 6, tier: 1, markDay: 20200101, markCount: 6 },
    ] });
    expect(myQuestsSchema.parse(r.body)).toEqual({ taken: [
      { key: "reader", progress: 12, tier: 0, target: 20, today: 7, dailyCap: 30 },
      { key: "viewer", progress: 6, tier: 1, target: 25, today: 0, dailyCap: 6 },
    ] });
  });
  it("needs sign-in", async () => {
    expect((await call("GET", "/me/quests", undefined, {}, false)).status).toBe(401);
  });
});

describe("POST /me/quests/marks", () => {
  it("passes valid items to the service and returns its results", async () => {
    mk.applyMarks.mockResolvedValue([{ key: "reader", ref: "p1", status: "counted", progress: 12, target: 20, tier: 0, points: 0, today: 3, dailyCap: 30 }]);
    const r = await call("POST", "/me/quests/marks", { items: [{ key: "reader", ref: "p1" }] });
    expect(r.status).toBe(200);
    expect(mk.applyMarks).toHaveBeenCalledWith("u1", [{ key: "reader", ref: "p1" }]);
    expect(questMarksResultSchema.parse(r.body).results[0]).toMatchObject({ status: "counted", today: 3, dailyCap: 30 });
  });
  it("400 on a bad body: unknown key, bad ref, more than 20 items", async () => {
    expect((await call("POST", "/me/quests/marks", { items: [{ key: "goat", ref: "x" }] })).status).toBe(400);
    expect((await call("POST", "/me/quests/marks", { items: [{ key: "reader", ref: "p 1" }] })).status).toBe(400);
    const many = Array.from({ length: 21 }, (_, i) => ({ key: "reader", ref: `p${i}` }));
    expect((await call("POST", "/me/quests/marks", { items: many })).status).toBe(400);
    expect((await call("POST", "/me/quests/marks", { items: [] })).status).toBe(400);
    expect(mk.applyMarks).not.toHaveBeenCalled();
  });
  it("403 for a banned user; 429 after 20 requests a minute", async () => {
    expect((await call("POST", "/me/quests/marks", { items: [{ key: "reader", ref: "p1" }] }, { "user.upsert": { id: "u1", role: "USER", bannedAt: new Date() } })).status).toBe(403);
    mk.applyMarks.mockResolvedValue([]);
    for (let i = 0; i < 20; i++) await call("POST", "/me/quests/marks", { items: [{ key: "reader", ref: "p1" }] });
    expect((await call("POST", "/me/quests/marks", { items: [{ key: "reader", ref: "p1" }] })).status).toBe(429);
  });
});

describe("POST /me/quests/:key/take | drop", () => {
  it("counts me first, then takes; returns my row", async () => {
    const order: string[] = [];
    bf.ensureAchievements.mockImplementation(async () => { order.push("ensure"); return false; });
    tk.setQuestTaken.mockImplementation(async () => { order.push("take"); return { row: row({ takenAt: new Date(), markDay: mskToday(), markCount: 4 }) }; });
    const r = await call("POST", "/me/quests/reader/take");
    expect(bf.ensureAchievements).toHaveBeenCalledWith("u1");
    expect(tk.setQuestTaken).toHaveBeenCalledWith("u1", "reader", true);
    expect(order).toEqual(["ensure", "take"]);
    expect(questToggleSchema.parse(r.body).item).toMatchObject({ key: "reader", taken: true, today: 4, medal: "locked" });
  });
  it("drop; 404 unknown quest; 409 finished; 403 banned", async () => {
    tk.setQuestTaken.mockResolvedValue({ row: row({ progress: 3 }) });
    expect((await call("POST", "/me/quests/reader/drop")).body.item).toMatchObject({ taken: false, progress: 3 });
    expect(tk.setQuestTaken).toHaveBeenLastCalledWith("u1", "reader", false);
    tk.setQuestTaken.mockResolvedValue({ error: "unknown_quest" });
    expect((await call("POST", "/me/quests/reader/take")).status).toBe(404);
    tk.setQuestTaken.mockResolvedValue({ error: "finished" });
    expect((await call("POST", "/me/quests/reader/take")).status).toBe(409);
    tk.setQuestTaken.mockResolvedValue({ error: "banned" });
    expect((await call("POST", "/me/quests/reader/take")).status).toBe(403);
    const banned = await call("POST", "/me/quests/reader/take", undefined, { "user.upsert": { id: "u1", role: "USER", bannedAt: new Date() } });
    expect(banned.status).toBe(403);
  });
  it("a key that isn't a quest → 404 at once: no limiter slot, no backfill, no service call", async () => {
    for (let i = 0; i < 35; i++) expect((await call("POST", "/me/quests/bullseye/take")).status).toBe(404);
    expect((await call("POST", "/me/quests/mix-player/take")).status).toBe(404);
    expect(bf.ensureAchievements).not.toHaveBeenCalled();
    expect(tk.setQuestTaken).not.toHaveBeenCalled();
    tk.setQuestTaken.mockResolvedValue({ row: row() });
    expect((await call("POST", "/me/quests/reader/take")).status).toBe(200);
  });
  it("429 after 30 toggles an hour", async () => {
    tk.setQuestTaken.mockResolvedValue({ row: row() });
    for (let i = 0; i < 30; i++) await call("POST", "/me/quests/reader/drop");
    expect((await call("POST", "/me/quests/reader/take")).status).toBe(429);
  });
});
