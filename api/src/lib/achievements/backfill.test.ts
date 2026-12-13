import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { ensureAchievements } from "./backfill";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

const now = new Date("2026-12-13T10:00:00Z");
const me = { achievementsAt: null, bannedAt: null, createdAt: new Date("2025-12-01T10:00:00Z"), avatarUrl: "a.webp", nickname: "pokerfox", telegramId: "42" };

function db(spec: FakeSpec = {}, user: Record<string, unknown> = me) {
  const upserts: { create: { key: string; progress: number; tier: number } }[] = [];
  const awards: string[] = [];
  let marked: unknown = null;
  h.db = fakePrisma({
    "user.findUnique": { achievementsAt: user.achievementsAt },
    $queryRaw: (sql: string) =>
      sql.includes("FOR UPDATE") ? [user]
        : sql.includes("LIMIT") ? [{ n: 412 }]
          : sql.includes("CommentReaction") ? [{ n: 12 }]
            : sql.includes("referredById") ? [{ n: 1 }] : [],
    "stake.findMany": [],
    "pointsEntry.findMany": [],
    "pointsEntry.findUnique": { id: "q" },
    "comment.findFirst": { id: "c1" },
    "subscription.count": 3,
    "feedback.count": 0,
    "userAchievement.findMany": [],
    "userAchievement.upsert": (a: (typeof upserts)[number]) => { upserts.push(a); return {}; },
    $executeRaw: (a: { sql: string; values: unknown[] }) => {
      const k = a.values.find((v) => typeof v === "string" && v.startsWith("ach:"));
      if (a.sql.includes("INSERT") && typeof k === "string") awards.push(k);
      return 1;
    },
    "user.update": (a: { data: unknown }) => { marked = a.data; return { id: "u1" }; }, // projected through select { id }
    ...spec,
  });
  return { upserts, awards, marked: () => marked };
}

describe("ensureAchievements", () => {
  it("does nothing for an initialised user (one cheap read, no transaction work)", async () => {
    const r = db({ $queryRaw: () => { throw new Error("must not lock"); } }, { ...me, achievementsAt: new Date() });
    expect(await ensureAchievements("u1", now)).toBe(false);
    expect(r.upserts).toEqual([]);
  });
  it("counts everything once, credits reached tiers and marks the user", async () => {
    const r = db();
    expect(await ensureAchievements("u1", now)).toBe(true);
    const got = Object.fromEntries(r.upserts.map((u) => [u.create.key, [u.create.progress, u.create.tier]]));
    expect(got).toEqual({
      "quiz-master": [1, 1], "first-word": [1, 1], soul: [12, 1], recruiter: [1, 1], fan: [3, 0], insider: [3, 1],
      "first-1000": [1, 1], anniversary: [1, 1],
    });
    expect(r.awards).toEqual(expect.arrayContaining(["ach:u1:first-1000:1", "ach:u1:anniversary:1", "ach:u1:soul:1", "ach:u1:insider:1"]));
    expect(r.marked()).toEqual({ achievementsAt: now });
  });
  it("«Год с нами» by Moscow dates, the same rule as the daily job", async () => {
    // signed up 02:00 MSK Dec 14 2025 (Dec 13 in UTC); at 00:10 MSK Dec 14 2026 it is reached, at 23:59 MSK Dec 13 not yet
    const signup = { ...me, createdAt: new Date("2025-12-13T23:00:00Z") };
    let r = db({}, signup);
    await ensureAchievements("u1", new Date("2026-12-13T21:10:00Z"));
    expect(r.awards).toContain("ach:u1:anniversary:1");
    r = db({}, signup);
    await ensureAchievements("u1", new Date("2026-12-13T20:59:00Z"));
    expect(r.awards).not.toContain("ach:u1:anniversary:1");
  });
  it("a banned user stays uncounted", async () => {
    const r = db({}, { ...me, bannedAt: new Date() });
    expect(await ensureAchievements("u1", now)).toBe(false);
    expect(r.upserts).toEqual([]);
    expect(r.marked()).toBeNull();
  });
});
