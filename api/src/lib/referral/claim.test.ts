// api/src/lib/referral/claim.test.ts
import { describe, it, expect } from "vitest";
import { canLinkReferrer, REFERRAL_WINDOW_DAYS } from "./claim";

const now = new Date("2026-12-12T12:00:00Z");
const me = { id: "u2", referredById: null, createdAt: new Date("2026-12-12T11:00:00Z") };
const inviter = { id: "u1", bannedAt: null, referredById: null };

describe("canLinkReferrer", () => {
  it("links a new user to an existing inviter", () => {
    expect(canLinkReferrer(me, inviter, now)).toEqual({ ok: true });
  });
  it("refuses: unknown code, self, already linked, banned inviter, a cycle", () => {
    expect(canLinkReferrer(me, null, now)).toEqual({ ok: false, reason: "unknown" });
    expect(canLinkReferrer(me, { ...inviter, id: "u2" }, now)).toEqual({ ok: false, reason: "self" });
    expect(canLinkReferrer({ ...me, referredById: "u9" }, inviter, now)).toEqual({ ok: false, reason: "already" });
    expect(canLinkReferrer(me, { ...inviter, bannedAt: new Date() }, now)).toEqual({ ok: false, reason: "unknown" });
    expect(canLinkReferrer(me, { ...inviter, referredById: "u2" }, now)).toEqual({ ok: false, reason: "cycle" });
  });
  it("only within 7 days of registration", () => {
    const old = new Date(now.getTime() - (REFERRAL_WINDOW_DAYS * 86_400_000 + 1));
    expect(canLinkReferrer({ ...me, createdAt: old }, inviter, now)).toEqual({ ok: false, reason: "too_late" });
  });
});
