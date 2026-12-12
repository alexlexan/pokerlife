// api/src/lib/points/settle.test.ts
import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { settleMarket } from "./settle";
import { computePayouts } from "./payouts";
import { fakePrisma } from "../../../test/fakePrisma";

const market = { id: "m1", status: "CLOSED", outcomes: [{ id: "o1", label: "Да", labelEn: "Yes" }, { id: "o2", label: "Нет", labelEn: "No" }] };
const stakes = [
  { id: "s1", userId: "u2", outcomeId: "o1", amount: 100 },
  { id: "s2", userId: "u3", outcomeId: "o2", amount: 300 },
];
const inviterOf = { bannedAt: null, referredById: "u1", referredBy: { bannedAt: null } };

function db(friends: Record<string, unknown>) {
  const inserts: unknown[][] = [];
  h.db = fakePrisma({
    "market.findUnique": market,
    "market.updateMany": { count: 1 },
    "stake.findMany": stakes,
    "stake.update": {},
    "user.findUnique": (a: { where: { id: string } }) => friends[a.where.id] ?? null,
    $executeRaw: (a: { sql: string; values: unknown[] }) => {
      if (a.sql.includes("INSERT")) inserts.push(a.values);
      return 1;
    },
  });
  return inserts;
}
const isShare = (v: unknown[]) => v.some((x) => typeof x === "string" && x.startsWith("ref:"));

describe("settleMarket referral shares", () => {
  it("credits 10% of the winner's profit to the inviter", async () => {
    const inserts = db({ u2: inviterOf });
    await settleMarket("m", "o1");
    const paid = computePayouts(stakes, "o1").payouts.s1; // 100 × 400 / 100 = 400
    expect(inserts.find((v) => v.includes("settle:s1"))).toContain(paid);
    const share = inserts.find((v) => v.includes("ref:settle:s1"));
    expect(share).toBeDefined();
    expect(share).toContain(Math.floor((paid - 100) / 10));
    expect(share).toContain("u1");
    expect(share).toContain("m1");
    expect(share).toContain("PAYOUT");
  });
  it("no share for the loser", async () => {
    const inserts = db({ u3: inviterOf });
    await settleMarket("m", "o1");
    expect(inserts.some(isShare)).toBe(false);
  });
  it("no share for a refund (void) or without an inviter", async () => {
    let inserts = db({ u2: inviterOf });
    await settleMarket("m", null);
    expect(inserts.some(isShare)).toBe(false);
    inserts = db({});
    await settleMarket("m", "o1");
    expect(inserts.some(isShare)).toBe(false);
  });
});
