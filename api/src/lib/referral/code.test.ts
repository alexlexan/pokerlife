// api/src/lib/referral/code.test.ts
import { describe, it, expect } from "vitest";
import { isRefCode, newRefCode, REF_CODE_ALPHABET } from "./code";

describe("referral code", () => {
  it("is 8 chars of the alphabet, without look-alikes", () => {
    for (let i = 0; i < 200; i++) {
      const c = newRefCode();
      expect(c).toMatch(/^[a-z0-9]{8}$/);
      expect(isRefCode(c)).toBe(true);
    }
    expect(REF_CODE_ALPHABET).not.toMatch(/[0o1li]/);
  });
  it("isRefCode rejects anything else", () => {
    expect(isRefCode("k7f3m2ab")).toBe(true);
    expect(isRefCode("K7F3M2AB")).toBe(false);
    expect(isRefCode("short")).toBe(false);
    expect(isRefCode("k7f3m2a0")).toBe(false);
  });
});
