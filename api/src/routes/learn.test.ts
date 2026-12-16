// api/src/routes/learn.test.ts — GET /learn/quiz?game=
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import learnRouter from "./learn";
import { errorHandler } from "../middleware/errorHandler";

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

async function get(path: string) {
  const res = await fetch(base + path);
  return { status: res.status, headers: res.headers, body: await res.json() };
}

describe("GET /learn/quiz", () => {
  it("defaults to hold'em, never cached", async () => {
    const r = await get("/learn/quiz");
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.body.game).toBe("holdem");
    expect(r.body.deals).toHaveLength(10);
    expect(r.body.deals[0].id).toMatch(/^d\d\d-/);
  });
  it("?game=razz: razz deals, no board", async () => {
    const r = await get("/learn/quiz?game=razz");
    expect(r.body.game).toBe("razz");
    expect(r.body.deals).toHaveLength(10);
    expect(r.body.deals[0].id).toMatch(/^rz\d\d-/);
    expect(r.body.deals[0].board).toEqual([]);
  });
  it("?game=omaha and ?game=short-deck carry their prefixes", async () => {
    expect((await get("/learn/quiz?game=omaha")).body.deals[0].id).toMatch(/^om\d\d-/);
    expect((await get("/learn/quiz?game=short-deck")).body.deals[0].id).toMatch(/^sd\d\d-/);
  });
  it("an unknown game → 400 invalid_game", async () => {
    const r = await get("/learn/quiz?game=poker");
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("invalid_game");
    expect((await get("/learn/quiz?game=razz&game=omaha")).status).toBe(400);
  });
});
