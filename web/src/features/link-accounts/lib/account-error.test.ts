import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { accountErrorKey, errorCode } from "./account-error";

describe("accountErrorKey", () => {
  it("known codes, per provider where the wording differs", () => {
    expect(accountErrorKey("account_taken", "telegram")).toBe("errors.takenTelegram");
    expect(accountErrorKey("account_taken", "x")).toBe("errors.takenX");
    expect(accountErrorKey("invalid_telegram", "telegram")).toBe("errors.invalidTelegram");
    expect(accountErrorKey("telegram_off", "telegram")).toBe("errors.telegramOff");
    expect(accountErrorKey("last_login", "telegram")).toBe("errors.lastLogin");
    expect(accountErrorKey("current_login", "telegram")).toBe("errors.currentLogin");
    expect(accountErrorKey("x_failed", "x")).toBe("errors.xFailed");
    expect(accountErrorKey("x_off", "x")).toBe("errors.xOff");
    expect(accountErrorKey("cancelled", "x")).toBe("errors.cancelled");
  });

  it("anything else → generic", () => {
    expect(accountErrorKey("weird", "x")).toBe("errors.generic");
    expect(accountErrorKey(null, "telegram")).toBe("errors.generic");
  });
});

describe("errorCode", () => {
  it("the API code of an ApiError, else null", () => {
    expect(errorCode(new ApiError(409, "account_taken"))).toBe("account_taken");
    expect(errorCode(new Error("x"))).toBeNull();
    expect(errorCode(null)).toBeNull();
  });
});
