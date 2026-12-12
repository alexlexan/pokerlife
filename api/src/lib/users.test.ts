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
  const upsert = vi.fn((_a: unknown) => row);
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

  it("telegram: upserts by telegramId with the username; no email", async () => {
    const upsert = db();
    expect(await resolveUser(telegram)).toEqual(row);
    const args = upsert.mock.calls[0][0] as { where: unknown; update: Record<string, unknown>; create: Record<string, unknown> };
    expect(args.where).toEqual({ telegramId: "777000" });
    expect(args.update).toEqual({ name: "Ann Lee", image: "https://t.me/a.jpg", telegramUsername: "annlee" });
    expect(args.create).toEqual({ telegramId: "777000", telegramUsername: "annlee", name: "Ann Lee", image: "https://t.me/a.jpg" });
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
