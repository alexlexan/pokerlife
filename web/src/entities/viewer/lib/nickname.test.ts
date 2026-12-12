// web/src/entities/viewer/lib/nickname.test.ts
import { describe, it, expect } from "vitest";
import { checkNickname } from "./nickname";

describe("checkNickname (client mirror of api/src/lib/profile/nickname.ts)", () => {
  it("normalizes", () => expect(checkNickname(" PokerFox ")).toEqual({ ok: true, nickname: "pokerfox" }));
  it("length", () => {
    expect(checkNickname("ab")).toEqual({ ok: false, error: "too_short" });
    expect(checkNickname("a".repeat(21))).toEqual({ ok: false, error: "too_long" });
  });
  it("chars and first letter", () => {
    expect(checkNickname("покер")).toEqual({ ok: false, error: "bad_chars" });
    expect(checkNickname("1fox")).toEqual({ ok: false, error: "must_start_with_letter" });
  });
  it("reserved", () => expect(checkNickname("pokerlife")).toEqual({ ok: false, error: "reserved" }));
});
