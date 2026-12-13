// POST /comments/:id/report — only established accounts hide a comment.
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import jwt from "jsonwebtoken";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));

import { commentsRouter } from "./comments";
import { errorHandler } from "../middleware/errorHandler";
import { fakePrisma } from "../../test/fakePrisma";
import { resetUserCache } from "../lib/users";
import { API_TOKEN_AUDIENCE, API_TOKEN_ISSUER } from "../lib/apiToken";

let server: Server;
let base: string;
beforeAll(async () => {
  process.env.API_JWT_SECRET = "test-secret-test-secret-test-secret-00";
  const app = express();
  app.use(express.json());
  app.use("/comments", commentsRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

async function report(established: number) {
  resetUserCache();
  let hidden = false;
  h.db = fakePrisma({
    "user.upsert": { id: "u1", role: "USER", bannedAt: null },
    "comment.findUnique": { userId: "u9" },
    "commentReport.create": {},
    "comment.update": { reportCount: 5, postId: "p1" },
    "commentReport.count": established,
    "comment.updateMany": () => { hidden = true; return { count: 1 }; },
    "post.update": {},
  });
  const token = jwt.sign({ sub: "g-1", provider: "google", email: "a@b.c" }, process.env.API_JWT_SECRET!, {
    algorithm: "HS256", issuer: API_TOKEN_ISSUER, audience: API_TOKEN_AUDIENCE, expiresIn: "1h",
  });
  const res = await fetch(`${base}/comments/c1/report`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
  return { status: res.status, hidden };
}

describe("POST /comments/:id/report", () => {
  it("five reports, only two from established accounts → stays visible", async () => {
    expect(await report(2)).toEqual({ status: 200, hidden: false });
  });
  it("three reports from established accounts → hidden", async () => {
    expect(await report(3)).toEqual({ status: 200, hidden: true });
  });
});
