import { describe, it, expect } from "vitest";
import express from "express";
import type { AddressInfo } from "net";
import { errorHandler } from "./errorHandler";

async function post(body: string) {
  const app = express();
  app.use(express.json({ limit: "1kb" }));
  app.post("/x", (_req, res) => { res.json({ ok: true }); });
  app.use(errorHandler);
  const server = app.listen(0);
  try {
    const { port } = server.address() as AddressInfo;
    const r = await fetch(`http://127.0.0.1:${port}/x`, { method: "POST", headers: { "content-type": "application/json" }, body });
    return { status: r.status, body: await r.json() };
  } finally {
    server.close();
  }
}

describe("errorHandler: body parser errors", () => {
  it("malformed JSON is a 400, not a 500", async () => {
    expect(await post("{bad")).toEqual({ status: 400, body: { error: "entity.parse.failed" } });
  });

  it("an oversized body is a 413", async () => {
    expect(await post(JSON.stringify({ a: "x".repeat(2000) }))).toEqual({ status: 413, body: { error: "entity.too.large" } });
  });

  it("a valid body passes through", async () => {
    expect(await post("{}")).toEqual({ status: 200, body: { ok: true } });
  });
});
