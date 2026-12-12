// api/src/lib/points/ledger.test.ts
import { describe, it, expect } from "vitest";
import { applyPoints, grantSignupBonus, SIGNUP_BONUS } from "./ledger";
import { fakePrisma } from "../../../test/fakePrisma";
import { HttpError } from "../httpError";

/** inserted / updated: what Postgres reports for the INSERT … ON CONFLICT and the UPDATE. */
function db(inserted: number, updated: number) {
  const calls: { sql: string; values: unknown[] }[] = [];
  const tx = fakePrisma({
    $executeRaw: (a: { sql: string; values: unknown[] }) => {
      calls.push(a);
      return a.sql.includes("INSERT") ? inserted : updated;
    },
  });
  return { tx, calls };
}

describe("applyPoints", () => {
  it("writes the entry, then moves the balance", async () => {
    const { tx, calls } = db(1, 1);
    expect(await applyPoints(tx, { userId: "u1", delta: 10, reason: "CHECKIN", key: "checkin:u1:2026-12-10" })).toBe(true);
    expect(calls).toHaveLength(2);
    expect(calls[0].sql).toContain('ON CONFLICT ("key") DO NOTHING');
    expect(calls[0].values).toContain("checkin:u1:2026-12-10");
    expect(calls[1].sql).toContain('"points" + ');
  });
  it("a repeated key changes nothing", async () => {
    const { tx, calls } = db(0, 1);
    expect(await applyPoints(tx, { userId: "u1", delta: 10, reason: "CHECKIN", key: "k" })).toBe(false);
    expect(calls).toHaveLength(1);
  });
  it("going below zero → 409 not_enough_points", async () => {
    const { tx, calls } = db(1, 0);
    const err = await applyPoints(tx, { userId: "u1", delta: -50, reason: "STAKE", key: "stake:r1" }).catch((e) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err).toMatchObject({ status: 409, code: "not_enough_points" });
    expect(calls).toHaveLength(3);
    expect(calls[2].sql).toContain("DELETE FROM \"PointsEntry\"");
    expect(calls[2].values).toContain("stake:r1");
  });
  it("stores fromUserId (referral shares)", async () => {
    const { tx, calls } = db(1, 1);
    await applyPoints(tx, { userId: "u1", delta: 1, reason: "REFERRAL", key: "ref:checkin:u2:2026-12-12", note: "CHECKIN", fromUserId: "u2" });
    expect(calls[0].sql).toContain('"fromUserId"');
    expect(calls[0].values).toContain("u2");
  });
  it("delta 0 is refused", async () => {
    const { tx } = db(1, 1);
    await expect(applyPoints(tx, { userId: "u1", delta: 0, reason: "ADJUST", key: "x" })).rejects.toThrow(/delta/);
  });
  it("non-integer and huge deltas are refused", async () => {
    const { tx } = db(1, 1);
    await expect(applyPoints(tx, { userId: "u1", delta: 1.5, reason: "ADJUST", key: "x" })).rejects.toThrow(/delta/);
    await expect(applyPoints(tx, { userId: "u1", delta: 2_000_000_000, reason: "ADJUST", key: "x" })).rejects.toThrow(/delta/);
  });
});

describe("grantSignupBonus", () => {
  it("is keyed by user", async () => {
    const { tx, calls } = db(1, 1);
    await grantSignupBonus(tx, "u7");
    expect(calls[0].values).toEqual(expect.arrayContaining(["u7", SIGNUP_BONUS, "signup:u7"]));
  });
});

describe("SIGNUP_BONUS", () => {
  it("is 15 (owner, 2026-12-12: small, so fresh accounts can't farm prizes)", () => {
    expect(SIGNUP_BONUS).toBe(15);
  });
});
