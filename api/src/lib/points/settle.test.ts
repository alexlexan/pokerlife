// api/src/lib/points/settle.test.ts
import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));
const ach = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock("../achievements/on-predictions", () => ({ onMarketSettled: ach.fn }));

import { settleMarket } from "./settle";
import { computePayouts } from "./payouts";
import { fakePrisma } from "../../../test/fakePrisma";

type StakeRow = { id: string; userId: string | null; outcomeId: string; amount: number };
const market = { id: "m1", status: "CLOSED", outcomes: [{ id: "o1", label: "Да", labelEn: "Yes" }, { id: "o2", label: "Нет", labelEn: "No" }] };
const stakes: StakeRow[] = [
  { id: "s1", userId: "u2", outcomeId: "o1", amount: 100 },
  { id: "s2", userId: "u3", outcomeId: "o2", amount: 300 },
];
const inviterOf = { bannedAt: null, referredById: "u1", referredBy: { bannedAt: null } };

/** friends: user id → the row user.findUnique returns (its referredById is the inviter). `log` keeps the raw SQL in call order. */
function db(friends: Record<string, { referredById: string | null } & Record<string, unknown>>, rows: StakeRow[] = stakes) {
  const inserts: unknown[][] = [];
  const log: { sql: string; values: unknown[] }[] = [];
  h.db = fakePrisma({
    "market.findUnique": market,
    "market.updateMany": { count: 1 },
    "stake.findMany": rows,
    "stake.update": {},
    "user.findUnique": (a: { where: { id: string } }) => friends[a.where.id] ?? null,
    "user.findMany": (a: { where: { id: { in: string[] } } }) =>
      a.where.id.in.map((id) => ({ id, referredById: friends[id]?.referredById ?? null })),
    $queryRaw: (sql: string, values: unknown[]) => {
      log.push({ sql, values });
      return [];
    },
    $executeRaw: (a: { sql: string; values: unknown[] }) => {
      log.push(a);
      if (a.sql.includes("INSERT")) inserts.push(a.values);
      return 1;
    },
  });
  return { inserts, log };
}
const isShare = (v: unknown[]) => v.some((x) => typeof x === "string" && x.startsWith("ref:"));
const shares = (inserts: unknown[][]) => inserts.filter(isShare);

describe("settleMarket referral shares", () => {
  it("credits 10% of the winner's profit to the inviter (key ref:settle:<market>:<user>)", async () => {
    const { inserts } = db({ u2: inviterOf });
    await settleMarket("m", "o1");
    const paid = computePayouts(stakes, "o1").payouts.s1; // 100 × 400 / 100 = 400
    expect(inserts.find((v) => v.includes("settle:s1"))).toContain(paid);
    const share = inserts.find((v) => v.includes("ref:settle:m1:u2"));
    expect(share).toBeDefined();
    expect(share).toContain(Math.floor((paid - 100) / 10));
    expect(share).toContain("u1");
    expect(share).toContain("m1");
    expect(share).toContain("PAYOUT");
  });
  it("no share for the loser", async () => {
    const { inserts } = db({ u3: inviterOf });
    await settleMarket("m", "o1");
    expect(inserts.some(isShare)).toBe(false);
  });
  it("no share for a refund (void) or without an inviter", async () => {
    let { inserts } = db({ u2: inviterOf });
    await settleMarket("m", null);
    expect(inserts.some(isShare)).toBe(false);
    ({ inserts } = db({}));
    await settleMarket("m", "o1");
    expect(inserts.some(isShare)).toBe(false);
  });
  it("a hedge (100 on Yes + 100 on No) breaks even → no share", async () => {
    const { inserts } = db({ u2: inviterOf }, [
      { id: "s1", userId: "u2", outcomeId: "o1", amount: 100 },
      { id: "s2", userId: "u2", outcomeId: "o2", amount: 100 },
    ]);
    await settleMarket("m", "o1");
    expect(inserts.find((v) => v.includes("settle:s1"))).toContain(200); // paid, but no profit
    expect(shares(inserts)).toHaveLength(0);
  });
  it("two winning stakes by one user → one share of 10% of the combined profit", async () => {
    const rows = [
      { id: "s1", userId: "u2", outcomeId: "o1", amount: 100 },
      { id: "s3", userId: "u2", outcomeId: "o1", amount: 50 },
      { id: "s2", userId: "u3", outcomeId: "o2", amount: 300 },
    ];
    const { inserts } = db({ u2: inviterOf }, rows);
    await settleMarket("m", "o1");
    const p = computePayouts(rows, "o1").payouts; // 300 + 150
    const s = shares(inserts);
    expect(s).toHaveLength(1);
    expect(s[0]).toContain("ref:settle:m1:u2");
    expect(s[0]).toContain(Math.floor((p.s1 + p.s3 - 150) / 10)); // 30
  });
  it("a winning and a losing stake with a positive net → share of the net", async () => {
    const rows = [
      { id: "s1", userId: "u2", outcomeId: "o1", amount: 100 },
      { id: "s3", userId: "u2", outcomeId: "o2", amount: 50 },
      { id: "s2", userId: "u3", outcomeId: "o2", amount: 250 },
    ];
    const { inserts } = db({ u2: inviterOf }, rows);
    await settleMarket("m", "o1");
    const s = shares(inserts);
    expect(s).toHaveLength(1);
    expect(s[0]).toContain(Math.floor((400 - 150) / 10)); // 25
  });
  it("locks stakers and their inviters in id order before any balance write", async () => {
    const { log } = db({ u3: inviterOf, u2: { ...inviterOf, referredById: "u9" } });
    await settleMarket("m", "o1");
    const lock = log.findIndex((c) => c.sql.includes('ORDER BY "id" FOR UPDATE'));
    const firstInsert = log.findIndex((c) => c.sql.includes("INSERT"));
    expect(lock).toBeGreaterThanOrEqual(0);
    expect(lock).toBeLessThan(firstInsert);
    expect(log[lock].sql).toContain('FROM "User"');
    expect([...(log[lock].values[0] as string[])].sort()).toEqual(["u1", "u2", "u3", "u9"]);
  });
});

describe("settleMarket achievements", () => {
  it("passes the stakes, the winner and refund to onMarketSettled", async () => {
    ach.fn.mockClear();
    db({});
    await settleMarket("m", "o1");
    expect(ach.fn).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ winnerId: "o1", refund: false, stakes: expect.any(Array) }));
    db({});
    await settleMarket("m", null);
    expect(ach.fn).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ winnerId: null, refund: true }));
  });
});
