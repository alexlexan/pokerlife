import { describe, it, expect, vi } from "vitest";
import express from "express";
import type { AddressInfo } from "net";
import { errorHandler, notFoundHandler } from "./errorHandler";
import { HttpError, sendError } from "../lib/httpError";
import { Prisma } from "../generated/prisma/client";

async function call(setup: (app: express.Express) => void, init: { method?: string; path?: string; body?: string } = {}) {
  const app = express();
  app.use(express.json({ limit: "1kb" }));
  setup(app);
  app.use(notFoundHandler);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  try {
    const { port } = server.address() as AddressInfo;
    const r = await fetch(`http://127.0.0.1:${port}${init.path ?? "/x"}`, {
      method: init.method ?? "POST",
      headers: { "content-type": "application/json" },
      ...(init.method === "GET" ? {} : { body: init.body ?? "{}" }),
    });
    return { status: r.status, body: await r.json() };
  } finally {
    server.close();
  }
}

const echo = (app: express.Express) => app.post("/x", (_req, res) => { res.json({ ok: true }); });
const throwing = (err: unknown) => (app: express.Express) =>
  app.get("/x", () => { throw err; });

describe("errorHandler: body parser errors", () => {
  it("malformed JSON is a 400 bad_json", async () => {
    const r = await call(echo, { body: "{bad" });
    expect(r.status).toBe(400);
    expect(r.body).toEqual({ error: "bad_json", message: expect.any(String) });
  });

  it("an oversized body is a 413 too_large", async () => {
    const r = await call(echo, { body: JSON.stringify({ a: "x".repeat(2000) }) });
    expect(r.status).toBe(413);
    expect(r.body).toEqual({ error: "too_large", message: expect.any(String) });
  });

  it("a valid body passes through", async () => {
    expect(await call(echo)).toEqual({ status: 200, body: { ok: true } });
  });
});

describe("errorHandler: thrown errors", () => {
  it("HttpError details go into the body when given", async () => {
    const r = await call(throwing(new HttpError(403, "not_eligible", "No", { blocks: ["account_too_new"] })), { method: "GET" });
    expect(r.body).toEqual({ error: "not_eligible", message: "No", details: { blocks: ["account_too_new"] } });
  });

  it("HttpError without details has no details key", async () => {
    const r = await call(throwing(new HttpError(403, "not_eligible", "No")), { method: "GET" });
    expect(r.body).toEqual({ error: "not_eligible", message: "No" });
  });

  it("HttpError passes through with its status, code and message", async () => {
    const r = await call(throwing(new HttpError(422, "nope", "Nope, not that")), { method: "GET" });
    expect(r).toEqual({ status: 422, body: { error: "nope", message: "Nope, not that" } });
  });

  it("Prisma P2002 is a 409 conflict", async () => {
    const err = new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "x", meta: { target: ["slug"] } });
    const r = await call(throwing(err), { method: "GET" });
    expect(r.status).toBe(409);
    expect(r.body).toEqual({ error: "conflict", message: expect.stringContaining("slug") });
  });

  it("Prisma P2003 (still referenced, onDelete: Restrict) is a 409 in_use", async () => {
    const err = new Prisma.PrismaClientKnownRequestError("fk", { code: "P2003", clientVersion: "x" });
    const r = await call(throwing(err), { method: "GET" });
    expect(r).toEqual({ status: 409, body: { error: "in_use", message: expect.any(String) } });
  });

  it("Prisma P2025 is a 404 not_found", async () => {
    const err = new Prisma.PrismaClientKnownRequestError("gone", { code: "P2025", clientVersion: "x" });
    const r = await call(throwing(err), { method: "GET" });
    expect(r).toEqual({ status: 404, body: { error: "not_found", message: expect.any(String) } });
  });

  it("anything else is a 500 internal without leaking the message", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await call(throwing(new Error("db password is hunter2")), { method: "GET" });
    spy.mockRestore();
    expect(r).toEqual({ status: 500, body: { error: "internal", message: "Internal server error" } });
  });
});

describe("notFoundHandler", () => {
  it("unknown routes get a JSON 404", async () => {
    const r = await call(echo, { method: "GET", path: "/nope" });
    expect(r).toEqual({ status: 404, body: { error: "not_found", message: "Route not found" } });
  });
});

describe("sendError", () => {
  it("writes { error, message } with the status", () => {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    sendError(res as never, 404, "not_found", "Player not found");
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: "not_found", message: "Player not found" });
  });
});
