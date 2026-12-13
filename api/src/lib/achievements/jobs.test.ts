import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { runAnniversaries, runMonthChampions, MONTH_CHAMPION_CONFIG } from "./jobs";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

function db(spec: FakeSpec) {
  const saved: [string, string, number][] = [];
  const raw: string[] = [];
  h.db = fakePrisma({
    $queryRaw: (sql: string, values: unknown[]) => {
      raw.push(sql);
      if (sql.includes("FOR UPDATE")) return [{ achievementsAt: values[0] === "fresh" ? null : new Date(), bannedAt: null }];
      return [];
    },
    "userAchievement.findMany": [],
    "userAchievement.upsert": (a: { where: { userId_key: { userId: string; key: string } }; update: { progress: number } }) => {
      saved.push([a.where.userId_key.userId, a.where.userId_key.key, a.update.progress]);
      return {};
    },
    $executeRaw: 1,
    ...spec,
  });
  return { saved, raw };
}

describe("runAnniversaries", () => {
  it("awards users whose year has passed, from the date windows only", async () => {
    let where: { OR: unknown[] } | undefined;
    const { saved } = db({
      "user.findFirst": { createdAt: new Date("2025-01-10T00:00:00Z") },
      "user.findMany": (a: { where: { OR: unknown[] } }) => {
        where = a.where;
        return [
          { id: "u1", createdAt: new Date("2025-12-13T08:00:00Z") }, // Dec 13: yesterday's anniversary (a missed run)
          { id: "u2", createdAt: new Date("2025-12-14T23:00:00Z") }, // 23:00 UTC Dec 14: today's, not a day late
          { id: "u3", createdAt: new Date("2025-12-15T00:30:00Z") }, // 00:30 UTC Dec 15: tomorrow
        ];
      },
    });
    expect(await runAnniversaries(new Date("2026-12-14T00:10:00Z"))).toBe(2); // the 00:10 UTC run, Dec 14
    expect(where!.OR).toHaveLength(1);
    expect(saved).toEqual([["u1", "anniversary", 1], ["u2", "anniversary", 1]]);
  });
  it("one failing user is logged and skipped; the others still get theirs", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const { saved } = db({
      "user.findFirst": { createdAt: new Date("2025-01-10T00:00:00Z") },
      "user.findMany": [
        { id: "bad", createdAt: new Date("2025-12-13T08:00:00Z") },
        { id: "ok", createdAt: new Date("2025-12-13T09:00:00Z") },
      ],
      $queryRaw: (sql: string, values: unknown[]) => {
        if (sql.includes("FOR UPDATE")) {
          if (values[0] === "bad") throw new Error("lock timeout");
          return [{ achievementsAt: new Date(), bannedAt: null }];
        }
        return [];
      },
    });
    expect(await runAnniversaries(new Date("2026-12-13T00:10:00Z"))).toBe(1);
    expect(saved).toEqual([["ok", "anniversary", 1]]);
    expect(err).toHaveBeenCalledWith(expect.stringContaining("bad"), expect.anything());
    err.mockRestore();
  });
});

describe("runMonthChampions", () => {
  it("ranks every finished month once, top 100 by net profit; writes even uninitialised users; remembers the month", async () => {
    let stored: unknown;
    const { saved, raw } = db({
      "config.findUnique": { value: "2026-11" },
      "market.findFirst": { resolvedAt: new Date("2026-11-05T00:00:00Z") },
      $queryRaw: (sql: string, values: unknown[]) => {
        raw.push(sql);
        if (sql.includes("FOR UPDATE")) return [{ achievementsAt: values[0] === "fresh" ? null : new Date(), bannedAt: null }];
        if (sql.includes("GROUP BY")) return [{ userId: "top", net: 900 }, { userId: "fresh", net: 50 }];
        return [];
      },
      "config.upsert": (a: { update: unknown }) => { stored = a.update; return {}; },
    });
    expect(await runMonthChampions(new Date("2027-01-01T00:30:00Z"))).toEqual(["2026-12"]);
    expect(saved).toEqual([["top", "month-champion", 3], ["fresh", "month-champion", 2]]);
    expect(stored).toEqual({ value: "2026-12" });
    expect(raw.find((s) => s.includes("GROUP BY"))).toContain('"bannedAt" IS NULL');
    expect(MONTH_CHAMPION_CONFIG).toBe("achievements.monthChampion");
  });
  it("one failing user is logged and skipped; the others get theirs and the month is still recorded", async () => {
    let stored: unknown;
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const { saved } = db({
      "config.findUnique": { value: "2026-11" },
      "market.findFirst": { resolvedAt: new Date("2026-11-05T00:00:00Z") },
      $queryRaw: (sql: string, values: unknown[]) => {
        if (sql.includes("FOR UPDATE")) {
          if (values[0] === "bad") throw new Error("lock timeout");
          return [{ achievementsAt: new Date(), bannedAt: null }];
        }
        if (sql.includes("GROUP BY")) return [{ userId: "bad", net: 900 }, { userId: "ok", net: 50 }];
        return [];
      },
      "config.upsert": (a: { update: unknown }) => { stored = a.update; return {}; },
    });
    expect(await runMonthChampions(new Date("2027-01-01T00:30:00Z"))).toEqual(["2026-12"]);
    expect(saved).toEqual([["ok", "month-champion", 2]]);
    expect(stored).toEqual({ value: "2026-12" });
    expect(err).toHaveBeenCalledWith(expect.stringContaining("bad"), expect.anything());
    err.mockRestore();
  });
  it("nothing to do in the same month", async () => {
    db({ "config.findUnique": { value: "2026-12" }, "market.findFirst": { resolvedAt: new Date("2026-11-05T00:00:00Z") } });
    expect(await runMonthChampions(new Date("2027-01-31T23:59:59Z"))).toEqual([]);
  });
});
