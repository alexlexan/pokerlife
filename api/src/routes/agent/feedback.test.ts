// api/src/routes/agent/feedback.test.ts — nr-admin feedback list | done.
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../../lib/prisma", () => ({ get prisma() { return h.db; } }));
const rc = vi.hoisted(() => ({ recount: vi.fn() }));
vi.mock("../../lib/achievements/recount", () => rc);
const notion = vi.hoisted(() => ({ set: vi.fn() }));
vi.mock("../../lib/notionFeedback", () => ({ setFeedbackPageStatus: notion.set }));

import feedbackRouter from "./feedback";
import { errorHandler } from "../../middleware/errorHandler";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/agent", feedbackRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));
beforeEach(() => { rc.recount.mockReset(); notion.set.mockReset(); notion.set.mockResolvedValue("updated"); });

async function call(spec: FakeSpec, path: string, method = "GET") {
  h.db = fakePrisma({ $queryRaw: [], ...spec });
  const res = await fetch(base + path, { method, headers: { "content-type": "application/json" }, body: method === "POST" ? "{}" : undefined });
  return { status: res.status, body: await res.json() };
}

describe("GET /agent/feedback", () => {
  it("lists NEW by default, oldest first", async () => {
    let where: unknown;
    const r = await call({ "feedback.findMany": (a: { where: unknown }) => { where = a.where; return [{ id: "f1", kind: "BUG", status: "NEW", text: "broken", pageUrl: null, createdAt: new Date(), notionPageId: null, user: { id: "u1", nickname: "pokerfox", email: null } }]; } }, "/agent/feedback");
    expect(r.status).toBe(200);
    expect(where).toEqual({ status: "NEW" });
    expect(r.body.feedback[0]).toMatchObject({ id: "f1", kind: "BUG" });
  });
  it("rejects an unknown status", async () => {
    expect((await call({}, "/agent/feedback?status=FIXED")).status).toBe(400);
  });
});

describe("POST /agent/feedback/:id/done", () => {
  it("moves NEW/IN_PROGRESS to DONE, recounts the author's «Багхантер» in the same transaction, sets Notion «Готово»", async () => {
    const order: string[] = [];
    rc.recount.mockImplementation(async () => { order.push("recount"); });
    const r = await call({
      "feedback.findUnique": { id: "f1", status: "NEW", kind: "DATA", userId: "u1", notionPageId: "page-1" },
      $queryRaw: (sql: string) => { if (sql.includes("FOR UPDATE")) order.push("lock"); return []; },
      "feedback.updateMany": () => { order.push("update"); return { count: 1 }; },
    }, "/agent/feedback/f1/done", "POST");
    expect(r.body).toEqual({ id: "f1", status: "DONE", notion: "updated" });
    expect(order).toEqual(["lock", "update", "recount"]);
    expect(rc.recount).toHaveBeenCalledWith(expect.anything(), "bughunter", "u1");
    expect(notion.set).toHaveBeenCalledWith("page-1", "DONE");
  });
  it("Notion: no page → not_mirrored; a failure is reported, the DB change stays", async () => {
    const spec = (notionPageId: string | null) => ({
      "feedback.findUnique": { id: "f1", status: "IN_PROGRESS", kind: "BUG", userId: "u1", notionPageId },
      "feedback.updateMany": { count: 1 },
    });
    expect((await call(spec(null), "/agent/feedback/f1/done", "POST")).body).toEqual({ id: "f1", status: "DONE", notion: "not_mirrored" });
    expect(notion.set).not.toHaveBeenCalled();
    notion.set.mockResolvedValue("failed");
    const r = await call(spec("page-1"), "/agent/feedback/f1/done", "POST");
    expect(r.status).toBe(200);
    expect(r.body.notion).toBe("failed");
  });
  it("already DONE with a Notion page: only retries Notion «Готово» (no second recount), 200 with already: true", async () => {
    const r = await call({
      "feedback.findUnique": { id: "f1", status: "DONE", kind: "BUG", userId: "u1", notionPageId: "page-1" },
      "feedback.updateMany": () => { throw new Error("must not write"); },
    }, "/agent/feedback/f1/done", "POST");
    expect(r).toEqual({ status: 200, body: { id: "f1", status: "DONE", notion: "updated", already: true } });
    expect(notion.set).toHaveBeenCalledWith("page-1", "DONE");
    expect(rc.recount).not.toHaveBeenCalled();
  });
  it("404 unknown, 409 already done; no recount for an anonymous report or an idea", async () => {
    expect((await call({ "feedback.findUnique": null }, "/agent/feedback/x/done", "POST")).status).toBe(404);
    expect((await call({ "feedback.findUnique": { id: "f1", status: "DONE", kind: "BUG", userId: "u1", notionPageId: null } }, "/agent/feedback/f1/done", "POST")).status).toBe(409);
    expect(notion.set).not.toHaveBeenCalled();
    expect((await call({ "feedback.findUnique": { id: "f1", status: "NEW", kind: "BUG", userId: "u1", notionPageId: null }, "feedback.updateMany": { count: 0 } }, "/agent/feedback/f1/done", "POST")).status).toBe(409);
    await call({ "feedback.findUnique": { id: "f2", status: "NEW", kind: "BUG", userId: null, notionPageId: null }, "feedback.updateMany": { count: 1 } }, "/agent/feedback/f2/done", "POST");
    await call({ "feedback.findUnique": { id: "f3", status: "NEW", kind: "IDEA", userId: "u1", notionPageId: null }, "feedback.updateMany": { count: 1 } }, "/agent/feedback/f3/done", "POST");
    expect(rc.recount).not.toHaveBeenCalled();
  });
});
