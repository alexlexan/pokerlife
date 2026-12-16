// api/src/lib/points/stake.test.ts
import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));
vi.mock("../achievements/on-predictions", () => ({ onStakePlaced: vi.fn() }));

import { placeStake } from "./stake";
import { fakePrisma } from "../../../test/fakePrisma";

const now = new Date("2026-12-14T12:00:00Z");
const market = { id: "m1", status: "OPEN", closesAt: new Date("2026-12-20T00:00:00Z"), festivalId: null };

function db() {
  const log: string[] = [];
  h.db = fakePrisma({
    "stake.findUnique": null,
    "market.findUnique": market,
    "marketOutcome.findMany": [{ id: "o1" }],
    "stake.create": { id: "s1" },
    "marketOutcome.update": {},
    "user.findUniqueOrThrow": { points: 5 },
    $queryRaw: (sql: string) => {
      log.push(sql);
      return sql.includes('"Market"') ? [{ id: "m1", status: "OPEN", closesAt: market.closesAt }] : [];
    },
    $executeRaw: (a: { sql: string }) => {
      log.push(a.sql);
      return 1;
    },
  });
  return log;
}

describe("placeStake lock order", () => {
  it("locks the market, then the user row FOR UPDATE, before the first PointsEntry insert", async () => {
    const log = db();
    await placeStake({ userId: "u1", slug: "x", outcomeId: "o1", amount: 10, requestId: "r1", now });
    const marketLock = log.findIndex((s) => s.includes('"Market"') && s.includes("FOR SHARE"));
    const userLock = log.findIndex((s) => s.includes('"User"') && s.includes("FOR UPDATE"));
    const insert = log.findIndex((s) => s.includes('INSERT INTO "PointsEntry"'));
    expect(marketLock).toBeGreaterThanOrEqual(0);
    expect(userLock).toBeGreaterThan(marketLock);
    expect(insert).toBeGreaterThan(userLock);
  });
});
