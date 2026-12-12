// web/src/entities/viewer/lib/nickname.test.ts
import { describe, it, expect } from "vitest";
import { checkNickname, nicknameKey } from "./nickname";

describe("checkNickname (client mirror of api/src/lib/profile/nickname.ts)", () => {
  it("keeps the case, trims and collapses spaces", () => {
    expect(checkNickname("  Иван   Петров ")).toEqual({ ok: true, nickname: "Иван Петров", key: "иванпетров" });
    expect(checkNickname("Ёжик")).toEqual({ ok: true, nickname: "Ёжик", key: "ежик" });
    expect(checkNickname("Poker.Fox-7")).toEqual({ ok: true, nickname: "Poker.Fox-7", key: "pokerfox7" });
  });
  it("length", () => {
    expect(checkNickname("ab")).toEqual({ ok: false, error: "too_short" });
    expect(checkNickname("a".repeat(25))).toEqual({ ok: false, error: "too_long" });
  });
  it("chars and first letter", () => {
    expect(checkNickname("иван!")).toEqual({ ok: false, error: "bad_chars" });
    expect(checkNickname("poker🦊")).toEqual({ ok: false, error: "bad_chars" });
    expect(checkNickname("7fox")).toEqual({ ok: false, error: "must_start_with_letter" });
  });
  it("reserved, by the key", () => {
    expect(checkNickname("Pokerlife Team")).toEqual({ ok: false, error: "reserved" });
    expect(checkNickname("Admin")).toEqual({ ok: false, error: "reserved" });
  });
  it("the key ignores case, ё and separators", () => {
    expect(nicknameKey("Иван Петров")).toBe(nicknameKey("иван_петров"));
    expect(nicknameKey("ИванПетров")).toBe("иванпетров");
  });
});
