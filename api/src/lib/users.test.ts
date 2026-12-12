// api/src/lib/users.test.ts — resolveUser: Google and Telegram accounts, the per-provider cache.
import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("./prisma", () => ({ get prisma() { return h.db; } }));

import { resolveUser, forgetUser, resetUserCache, type ApiClaims } from "./users";
import { fakePrisma } from "../../test/fakePrisma";

const row = { id: "u1", role: "USER", bannedAt: null };
const google: ApiClaims = { sub: "g-1", provider: "google", email: "a@b.c", name: "Ann", picture: "https://g/p.jpg", username: null };
const telegram: ApiClaims = { sub: "777000", provider: "telegram", email: null, name: "Ann Lee", picture: "https://t.me/a.jpg", username: "annlee" };

function db() {
  const upsert = vi.fn((_a: unknown) => ({ ...row, googleId: "g-1", name: null, image: null }));
  h.db = fakePrisma({ "user.upsert": upsert });
  return upsert;
}

beforeEach(() => resetUserCache());

describe("resolveUser", () => {
  it("google: upserts by googleId, refreshes name/picture/email", async () => {
    const upsert = db();
    expect(await resolveUser(google)).toEqual(row);
    expect(upsert.mock.calls[0][0]).toMatchObject({
      where: { googleId: "g-1" },
      update: { name: "Ann", image: "https://g/p.jpg", email: "a@b.c" },
      create: { googleId: "g-1", email: "a@b.c", name: "Ann", image: "https://g/p.jpg" },
    });
  });

  it("telegram sign-up: upserts by telegramId with the username; no email; nothing else written", async () => {
    const upsert = vi.fn((_a: unknown) => ({ ...row, googleId: null, name: "Ann Lee", image: "https://t.me/a.jpg" }));
    const update = vi.fn();
    h.db = fakePrisma({ "user.upsert": upsert, "user.update": update });
    expect(await resolveUser(telegram)).toEqual(row);
    const args = upsert.mock.calls[0][0] as { where: unknown; update: Record<string, unknown>; create: Record<string, unknown> };
    expect(args.where).toEqual({ telegramId: "777000" });
    expect(args.update).toEqual({ telegramUsername: "annlee" });
    expect(args.create).toEqual({ telegramId: "777000", telegramUsername: "annlee", name: "Ann Lee", image: "https://t.me/a.jpg" });
    expect(update).not.toHaveBeenCalled();
  });

  it("telegram-only user: a changed Telegram name/photo is refreshed", async () => {
    const update = vi.fn((_a: unknown) => row);
    h.db = fakePrisma({ "user.upsert": { ...row, googleId: null, name: "Old", image: null }, "user.update": update });
    await resolveUser(telegram);
    expect(update.mock.calls[0][0]).toMatchObject({ where: { id: "u1" }, data: { name: "Ann Lee", image: "https://t.me/a.jpg" } });
  });

  it("a Google user signing in with linked Telegram keeps the Google name and photo", async () => {
    const update = vi.fn();
    h.db = fakePrisma({ "user.upsert": { ...row, googleId: "g-1", name: "Ann", image: "https://g/p.jpg" }, "user.update": update });
    expect(await resolveUser(telegram)).toEqual(row);
    expect(update).not.toHaveBeenCalled();
  });

  it("names are clamped to 128 characters", async () => {
    const upsert = vi.fn((_a: unknown) => ({ ...row, googleId: null, name: "x".repeat(128), image: "https://t.me/a.jpg" }));
    h.db = fakePrisma({ "user.upsert": upsert, "user.update": vi.fn() });
    await resolveUser({ ...telegram, name: "x".repeat(300) });
    expect((upsert.mock.calls[0][0] as { create: { name: string } }).create.name).toHaveLength(128);
  });

  it("caches per provider: the same sub under another provider is another account", async () => {
    const upsert = db();
    await resolveUser(google);
    await resolveUser(google);
    expect(upsert).toHaveBeenCalledTimes(1);
    await resolveUser({ ...telegram, sub: "g-1" });
    expect(upsert).toHaveBeenCalledTimes(2);
  });

  it("forgetUser drops every cached entry of that internal user id", async () => {
    const upsert = db();
    await resolveUser(google);
    await resolveUser(telegram); // both resolve to u1 (a Google user with Telegram linked)
    forgetUser("u1");
    await resolveUser(google);
    await resolveUser(telegram);
    expect(upsert).toHaveBeenCalledTimes(4);
    forgetUser("someone-else");
    await resolveUser(google);
    expect(upsert).toHaveBeenCalledTimes(4);
  });
});
