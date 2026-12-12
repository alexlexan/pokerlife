// api/src/lib/points/referral.test.ts
import { describe, it, expect } from "vitest";
import { creditReferrer, referralShare } from "./referral";
import { fakePrisma } from "../../../test/fakePrisma";

describe("referralShare", () => {
  it("is 10% rounded down", () => {
    expect(referralShare(10)).toBe(1);
    expect(referralShare(340)).toBe(34);
    expect(referralShare(9)).toBe(0);
    expect(referralShare(0)).toBe(0);
    expect(referralShare(-50)).toBe(0);
  });
});

/** friend: the row user.findUnique returns for the earning user. */
function db(friend: unknown) {
  const writes: { sql: string; values: unknown[] }[] = [];
  const tx = fakePrisma({
    "user.findUnique": friend,
    $executeRaw: (a: { sql: string; values: unknown[] }) => {
      writes.push(a);
      return 1;
    },
  });
  return { tx, writes };
}

const base = { friendId: "u2", earned: 10, source: "CHECKIN" as const, sourceKey: "checkin:u2:2026-12-12" };

describe("creditReferrer", () => {
  it("credits 10% to the inviter with key ref:<sourceKey>", async () => {
    const { tx, writes } = db({ bannedAt: null, referredById: "u1", referredBy: { bannedAt: null } });
    expect(await creditReferrer(tx, base)).toBe(1);
    expect(writes[0].values).toEqual(expect.arrayContaining(["u1", 1, "REFERRAL", "ref:checkin:u2:2026-12-12", "CHECKIN", "u2"]));
  });
  it("passes the market of a won prediction", async () => {
    const { tx, writes } = db({ bannedAt: null, referredById: "u1", referredBy: { bannedAt: null } });
    expect(await creditReferrer(tx, { friendId: "u2", earned: 340, source: "PAYOUT", sourceKey: "settle:s1", marketId: "m1" })).toBe(34);
    expect(writes[0].values).toContain("m1");
  });
  it("nothing without an inviter", async () => {
    const { tx, writes } = db({ bannedAt: null, referredById: null, referredBy: null });
    expect(await creditReferrer(tx, base)).toBe(0);
    expect(writes).toHaveLength(0);
  });
  it("nothing when the friend or the inviter is banned", async () => {
    const a = db({ bannedAt: new Date(), referredById: "u1", referredBy: { bannedAt: null } });
    expect(await creditReferrer(a.tx, base)).toBe(0);
    const b = db({ bannedAt: null, referredById: "u1", referredBy: { bannedAt: new Date() } });
    expect(await creditReferrer(b.tx, base)).toBe(0);
    expect([...a.writes, ...b.writes]).toHaveLength(0);
  });
  it("nothing below 1 point (and no DB read)", async () => {
    const { tx, writes } = db(undefined);
    expect(await creditReferrer(tx, { ...base, earned: 9 })).toBe(0);
    expect(writes).toHaveLength(0);
  });
});
