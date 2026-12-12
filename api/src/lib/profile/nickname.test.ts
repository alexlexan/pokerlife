// api/src/lib/profile/nickname.test.ts
import { describe, it, expect } from "vitest";
import { checkNickname, nicknameKey, nicknameChangeAvailableAt, NICKNAME_COOLDOWN_DAYS } from "./nickname";

describe("checkNickname", () => {
  it("keeps the case, trims and collapses spaces; the key ignores case and separators", () => {
    expect(checkNickname("  Иван   Петров ")).toEqual({ ok: true, nickname: "Иван Петров", key: "иванпетров" });
    expect(checkNickname("PokerFox_7")).toEqual({ ok: true, nickname: "PokerFox_7", key: "pokerfox7" });
  });
  it("folds ё into е in the key", () => {
    expect(checkNickname("Ёжик")).toEqual({ ok: true, nickname: "Ёжик", key: "ежик" });
  });
  it("allows Latin, Cyrillic, digits, space, _ - .", () => {
    expect(checkNickname("Poker.Fox-7")).toEqual({ ok: true, nickname: "Poker.Fox-7", key: "pokerfox7" });
  });
  it("rejects too short and too long", () => {
    expect(checkNickname("ab")).toEqual({ ok: false, error: "too_short" });
    expect(checkNickname("a".repeat(25))).toEqual({ ok: false, error: "too_long" });
    expect(checkNickname("a".repeat(24))).toMatchObject({ ok: true });
  });
  it("rejects other characters", () => {
    expect(checkNickname("иван!")).toEqual({ ok: false, error: "bad_chars" });
    expect(checkNickname("poker🦊")).toEqual({ ok: false, error: "bad_chars" });
    expect(checkNickname("poker@fox")).toEqual({ ok: false, error: "bad_chars" });
  });
  it("must start with a letter", () => {
    expect(checkNickname("7fox")).toEqual({ ok: false, error: "must_start_with_letter" });
    expect(checkNickname("_fox")).toEqual({ ok: false, error: "must_start_with_letter" });
  });
  it("rejects reserved names and anything starting with pokerlife, by the key", () => {
    expect(checkNickname("Admin")).toEqual({ ok: false, error: "reserved" });
    expect(checkNickname("Pokerlife Team")).toEqual({ ok: false, error: "reserved" });
    expect(checkNickname("PokerLife_team")).toEqual({ ok: false, error: "reserved" });
  });
  it("rejects profanity in a word or the whole key", () => {
    expect(checkNickname("fuck_you")).toEqual({ ok: false, error: "profane" });
    expect(checkNickname("Fuck You")).toEqual({ ok: false, error: "profane" });
  });
});

describe("nicknameKey", () => {
  it("lower-cases, folds ё/Ё and drops spaces _ - .", () => {
    expect(nicknameKey("Иван Петров")).toBe("иванпетров");
    expect(nicknameKey("иван_петров")).toBe("иванпетров");
    expect(nicknameKey("ИванПетров")).toBe("иванпетров");
    expect(nicknameKey("Poker.Fox-7")).toBe("pokerfox7");
    expect(nicknameKey("ЁЖИК")).toBe("ежик");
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
