import { describe, expect, it } from "vitest";
import { telegramAuthResult } from "./telegram-login";

describe("telegramAuthResult", () => {
  it("the signed user as Telegram sent it; false (cancelled) or junk → null", () => {
    const user = { id: 42, first_name: "Ann", auth_date: 1765000000, hash: "a".repeat(64) };
    expect(telegramAuthResult(user)).toBe(user);
    expect(telegramAuthResult(false)).toBeNull();
    expect(telegramAuthResult(undefined)).toBeNull();
    expect(telegramAuthResult({ first_name: "no id" })).toBeNull();
    expect(telegramAuthResult({ id: 42, auth_date: 1 })).toBeNull();
  });
});
