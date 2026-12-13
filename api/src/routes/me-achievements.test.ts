// api/src/routes/me-achievements.test.ts — GET /me/achievements.
import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));
const bf = vi.hoisted(() => ({ ensureAchievements: vi.fn() }));
vi.mock("../lib/achievements/backfill", () => bf);

import meAchievementsRouter from "./me-achievements";
import { requireAuth } from "../middleware/auth";
import { errorHandler } from "../middleware/errorHandler";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";
import { resetUserCache } from "../lib/users";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";
import { myAchievementsSchema } from "../contracts/achievements";

process.env.API_JWT_SECRET = "me-achievements-test-secret";
const token = jwt.sign({ sub: "g-mach", email: "a@b.c", name: "Ann" }, "me-achievements-test-secret", {
  issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE, expiresIn: "1h",
});

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/me", requireAuth, meAchievementsRouter); // in the app it sits behind me.ts's requireAuth
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));
beforeEach(() => { bf.ensureAchievements.mockReset(); bf.ensureAchievements.mockResolvedValue(false); });

async function call(spec: FakeSpec, path: string, auth = true) {
  resetUserCache();
  h.db = fakePrisma({
    "user.upsert": { id: "u1", role: "USER", bannedAt: null },
    "user.findUniqueOrThrow": { createdAt: new Date("2026-03-01T09:00:00Z") },
    ...spec,
  });
  const res = await fetch(base + path, { headers: auth ? { authorization: `Bearer ${token}` } : {} });
  return { status: res.status, body: await res.json() };
}

/** quest columns: not taken, no marks */
const q = { takenAt: null, markDay: 0, markCount: 0 };
/** today's MSK date as yyyymmdd (UserAchievement.markDay) */
const mskToday = () => Number(new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10).replaceAll("-", ""));

describe("GET /me/achievements", () => {
  it("counts me first, then returns rows with medals, revealed secrets, showcase and points", async () => {
    const order: string[] = [];
    bf.ensureAchievements.mockImplementation(async () => { order.push("ensure"); return true; });
    const r = await call({
      "userAchievement.findMany": () => {
        order.push("read");
        return [
          { key: "bullseye", progress: 22, current: 0, tier: 1, tierAt: new Date("2026-12-12T10:00:00Z"), ...q },
          { key: "run-good", progress: 1, current: 0, tier: 1, tierAt: new Date("2026-12-13T10:00:00Z"), ...q },
          { key: "regular", progress: 4, current: 2, tier: 0, tierAt: null, ...q },
          { key: "goat", progress: 3, current: 0, tier: 1, tierAt: null, ...q }, // not in the catalog: dropped
        ];
      },
    }, "/me/achievements");
    expect(r.status).toBe(200);
    expect(bf.ensureAchievements).toHaveBeenCalledWith("u1");
    expect(order).toEqual(["ensure", "read"]);
    const body = myAchievementsSchema.parse(r.body);
    expect(body.items.map((i) => [i.key, i.medal])).toEqual([["bullseye", "bronze"], ["run-good", "special"], ["regular", "locked"]]);
    expect(body.items[0]).toEqual({ key: "bullseye", progress: 22, current: 0, tier: 1, taken: false, today: 0, medal: "bronze", tierAt: "2026-12-12T10:00:00.000Z" });
    expect(body.revealed.map((a) => [a.key, a.title])).toEqual([["run-good", "Ран гуд"]]);
    expect(body.showcase).toEqual(["run-good", "bullseye"]);
    expect(body.earned).toBe(240);
    expect(body.registeredAt).toBe("2026-03-01T09:00:00.000Z");
  });
  it("«Весь сезон» from a past season shows 0 progress; this season's shows its count", async () => {
    const year = new Date(Date.now() + 3 * 3600_000).getUTCFullYear();
    const r = await call({
      "userAchievement.findMany": [
        { key: "whole-season", progress: 3, current: year - 1, tier: 0, tierAt: null, ...q },
      ],
    }, "/me/achievements");
    expect(r.body.items[0]).toMatchObject({ key: "whole-season", progress: 0, tier: 0 });
    const now = await call({ "userAchievement.findMany": [{ key: "whole-season", progress: 2, current: year, tier: 0, tierAt: null, ...q }] }, "/me/achievements");
    expect(now.body.items[0]).toMatchObject({ progress: 2 });
  });
  it("a taken quest says so, with today's marks (only today's count)", async () => {
    const r = await call({ "userAchievement.findMany": [
      { key: "reader", progress: 12, current: 0, tier: 0, tierAt: null, takenAt: new Date(), markDay: mskToday(), markCount: 7 },
      { key: "viewer", progress: 2, current: 0, tier: 0, tierAt: null, takenAt: new Date(), markDay: 20200101, markCount: 6 },
    ] }, "/me/achievements");
    expect(r.body.items[0]).toMatchObject({ key: "reader", progress: 12, taken: true, today: 7, medal: "locked" });
    expect(r.body.items[1]).toMatchObject({ key: "viewer", taken: true, today: 0 });
  });
  it("a banned user is not counted", async () => {
    await call({ "user.upsert": { id: "u1", role: "USER", bannedAt: new Date() }, "userAchievement.findMany": [] }, "/me/achievements");
    expect(bf.ensureAchievements).not.toHaveBeenCalled();
  });
  it("needs sign-in", async () => {
    expect((await call({}, "/me/achievements", false)).status).toBe(401);
  });
});
