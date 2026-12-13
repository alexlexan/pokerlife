import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));

import pointsRouter from "./points";
import { fakePrisma } from "../../test/fakePrisma";
import { leaderboardSchema } from "../contracts/markets";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use("/points", pointsRouter);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe("GET /points/leaderboard", () => {
  it("shows the nickname and uploaded avatar instead of the Google ones", async () => {
    h.db = fakePrisma({
      "user.findMany": [
        { nickname: "pokerfox", name: "Иван Петров", avatarUrl: "https://cdn/a.webp", image: "https://g/1.jpg", frameId: "frame-neon", nickStyleId: "nick-gold", badgeId: null, points: 900 },
        { nickname: null, name: "Анна", avatarUrl: null, image: "https://g/2.jpg", frameId: null, nickStyleId: null, badgeId: null, points: 500 },
      ],
    });
    const body = leaderboardSchema.parse(await (await fetch(`${base}/points/leaderboard`)).json());
    expect(body.leaders).toEqual([
      { rank: 1, name: "pokerfox", image: "https://cdn/a.webp", look: { frame: "frame-neon", nick: "nick-gold", badge: null }, points: 900 },
      { rank: 2, name: "Анна", image: "https://g/2.jpg", look: { frame: null, nick: null, badge: null }, points: 500 },
    ]);
  });
});
