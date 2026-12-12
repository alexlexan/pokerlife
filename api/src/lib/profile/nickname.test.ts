// api/src/lib/profile/nickname.test.ts
import { describe, it, expect } from "vitest";
import { checkNickname, nicknameChangeAvailableAt, NICKNAME_COOLDOWN_DAYS } from "./nickname";

describe("checkNickname", () => {
  it("trims and lower-cases a good nickname", () => {
    expect(checkNickname("  PokerFox_7 ")).toEqual({ ok: true, nickname: "pokerfox_7" });
  });
  it("rejects too short and too long", () => {
    expect(checkNickname("ab")).toEqual({ ok: false, error: "too_short" });
    expect(checkNickname("a".repeat(21))).toEqual({ ok: false, error: "too_long" });
  });
  it("rejects characters outside a-z 0-9 _", () => {
    expect(checkNickname("покер")).toEqual({ ok: false, error: "bad_chars" });
    expect(checkNickname("poker fox")).toEqual({ ok: false, error: "bad_chars" });
    expect(checkNickname("poker.fox")).toEqual({ ok: false, error: "bad_chars" });
  });
  it("must start with a letter", () => {
    expect(checkNickname("7fox")).toEqual({ ok: false, error: "must_start_with_letter" });
    expect(checkNickname("_fox")).toEqual({ ok: false, error: "must_start_with_letter" });
  });
  it("rejects reserved names and anything starting with pokerlife", () => {
    expect(checkNickname("admin")).toEqual({ ok: false, error: "reserved" });
    expect(checkNickname("PokerLife_team")).toEqual({ ok: false, error: "reserved" });
  });
  it("rejects profanity", () => {
    expect(checkNickname("fuck_you")).toEqual({ ok: false, error: "profane" });
  });
});

describe("nicknameChangeAvailableAt", () => {
  const now = new Date("2026-12-12T12:00:00Z");
  it("is null when never changed (first set is free)", () => {
    expect(nicknameChangeAvailableAt(null, now)).toBeNull();
  });
  it("is the end of the cooldown while it runs", () => {
    const changed = new Date("2026-12-01T12:00:00Z");
    expect(nicknameChangeAvailableAt(changed, now)?.toISOString()).toBe("2026-12-31T12:00:00.000Z");
  });
  it("is null once the cooldown has passed", () => {
    const changed = new Date(now.getTime() - NICKNAME_COOLDOWN_DAYS * 86_400_000);
    expect(nicknameChangeAvailableAt(changed, now)).toBeNull();
  });
});
