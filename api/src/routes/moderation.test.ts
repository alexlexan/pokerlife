// Route tests for POST /moderation/players/:slug/account over a scripted prisma.
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));

import { moderationRouter } from "./comments";
import { errorHandler } from "../middleware/errorHandler";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/moderation", moderationRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));
beforeEach(() => {
  process.env.SYNC_SECRET = "sync-secret";
});

/** Scripted db that records every write. */
function db(user: { id: string; playerId: string | null } | null) {
  const writes: { op: string; args: unknown }[] = [];
  const spec: FakeSpec = {
    "player.findUnique": { id: "pl1" },
    "user.findUnique": user,
    "user.updateMany": (args: unknown) => {
      writes.push({ op: "updateMany", args });
      return { count: 1 };
    },
    "user.update": (args: unknown) => {
      writes.push({ op: "update", args });
      return { id: user?.id };
    },
  };
  return { spec, writes };
}

async function link(spec: FakeSpec, body: unknown) {
  h.db = fakePrisma(spec);
  const res = await fetch(`${base}/moderation/players/ivan/account`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-sync-secret": "sync-secret" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

describe("POST /moderation/players/:slug/account", () => {
  it("an unknown email is 404 and the current link stays", async () => {
    const { spec, writes } = db(null);
    const r = await link(spec, { email: "nobody@x.y" });
    expect(r.status).toBe(404);
    expect(writes).toEqual([]);
  });

  it("an account linked to another player is 409 and nothing changes", async () => {
    const { spec, writes } = db({ id: "u1", playerId: "pl2" });
    const r = await link(spec, { email: "a@b.c" });
    expect(r.status).toBe(409);
    expect(writes).toEqual([]);
  });

  it("links the account: the player's other account is unlinked, then this one is set", async () => {
    const { spec, writes } = db({ id: "u1", playerId: null });
    const r = await link(spec, { email: "a@b.c" });
    expect(r).toEqual({ status: 200, body: { ok: true, linked: "a@b.c" } });
    expect(writes).toEqual([
      { op: "updateMany", args: { where: { playerId: "pl1", id: { not: "u1" } }, data: { playerId: null } } },
      { op: "update", args: { where: { id: "u1" }, data: { playerId: "pl1" } } },
    ]);
  });

  it("looks the account up by the trimmed email (stored as Google sends it, not case-folded)", async () => {
    const { spec, writes } = db({ id: "u1", playerId: null });
    const lookups: unknown[] = [];
    spec["user.findUnique"] = (args: unknown) => { lookups.push(args); return { id: "u1", playerId: null }; };
    const r = await link(spec, { email: "  a@b.c \n" });
    expect(r).toEqual({ status: 200, body: { ok: true, linked: "a@b.c" } });
    expect(lookups).toEqual([{ where: { email: "a@b.c" }, select: { id: true, playerId: true } }]);
    expect(writes.some((w) => w.op === "update")).toBe(true);
  });

  it("re-linking the same account is a no-op success", async () => {
    const { spec, writes } = db({ id: "u1", playerId: "pl1" });
    const r = await link(spec, { email: "a@b.c" });
    expect(r.status).toBe(200);
    expect(writes.filter((w) => w.op === "update")).toEqual([]);
  });

  it("email null unlinks the player's account", async () => {
    const { spec, writes } = db(null);
    const r = await link(spec, { email: null });
    expect(r).toEqual({ status: 200, body: { ok: true, linked: null } });
    expect(writes).toEqual([{ op: "updateMany", args: { where: { playerId: "pl1" }, data: { playerId: null } } }]);
  });

  it("a non-string email is 400", async () => {
    const { spec, writes } = db(null);
    expect((await link(spec, { email: 5 })).status).toBe(400);
    expect((await link(spec, {})).status).toBe(400);
    expect(writes).toEqual([]);
  });
});

describe("POST /moderation/users/ban", () => {
  async function ban(spec: FakeSpec, body: unknown) {
    h.db = fakePrisma(spec);
    const res = await fetch(`${base}/moderation/users/ban`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-sync-secret": "sync-secret" },
      body: JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  }
  const writes = () => vi.fn((_a: unknown) => ({ id: "u1" }));

  it("by email (trimmed), as before", async () => {
    const find = vi.fn((_a: unknown) => ({ id: "u1" }));
    const update = writes();
    const r = await ban({ "user.findUnique": find, "user.update": update }, { email: " a@b.c " });
    expect(r).toEqual({ status: 200, body: { ok: true, banned: true } });
    expect(find.mock.calls[0][0]).toMatchObject({ where: { email: "a@b.c" } });
    expect(update.mock.calls[0][0]).toMatchObject({ where: { id: "u1" }, data: { bannedAt: expect.any(Date) } });
  });

  it("by userId; unban", async () => {
    const find = vi.fn((_a: unknown) => ({ id: "u7" }));
    const update = writes();
    const r = await ban({ "user.findUnique": find, "user.update": update }, { userId: "u7", banned: false });
    expect(r).toEqual({ status: 200, body: { ok: true, banned: false } });
    expect(find.mock.calls[0][0]).toMatchObject({ where: { id: "u7" } });
    expect(update.mock.calls[0][0]).toMatchObject({ where: { id: "u7" }, data: { bannedAt: null } });
  });

  it("by Telegram username, with or without @, case-insensitive", async () => {
    for (const name of ["@AnnLee", "annlee"]) {
      const find = vi.fn((_a: unknown) => [{ id: "u9" }]);
      const update = writes();
      const r = await ban({ "user.findMany": find, "user.update": update }, { telegramUsername: name });
      expect(r.status).toBe(200);
      expect(find.mock.calls[0][0]).toMatchObject({ where: { telegramUsername: { equals: name.replace(/^@/, ""), mode: "insensitive" } } });
      expect(update.mock.calls[0][0]).toMatchObject({ where: { id: "u9" } });
    }
  });

  it("two accounts with that Telegram username → 409 ambiguous, nothing written", async () => {
    const update = writes();
    const r = await ban({ "user.findMany": [{ id: "u1" }, { id: "u2" }], "user.update": update }, { telegramUsername: "ann" });
    expect(r.status).toBe(409);
    expect(r.body.error).toBe("ambiguous");
    expect(update).not.toHaveBeenCalled();
  });

  it("unknown user → 404; nothing to find by → 400", async () => {
    expect((await ban({ "user.findUnique": null }, { email: "x@y.z" })).status).toBe(404);
    expect((await ban({ "user.findUnique": null }, { userId: "nope" })).status).toBe(404);
    expect((await ban({ "user.findMany": [] }, { telegramUsername: "@nobody" })).status).toBe(404);
    const none = await ban({}, { telegramUsername: "@" });
    expect(none.status).toBe(400);
    expect(none.body.error).toBe("invalid_body");
    expect((await ban({}, {})).status).toBe(400);
  });

  it('banned: "false" (a string) → 400, nobody banned', async () => {
    const update = writes();
    const r = await ban({ "user.findUnique": { id: "u1" }, "user.update": update }, { userId: "u1", banned: "false" });
    expect(r.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("POST /moderation/comments/:id/hide", () => {
  it('hidden: "false" (a string) → 400, nothing changed', async () => {
    h.db = fakePrisma({});
    const res = await fetch(`${base}/moderation/comments/c1/hide`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-sync-secret": "sync-secret" },
      body: JSON.stringify({ hidden: "false" }),
    });
    expect(res.status).toBe(400);
  });
});
