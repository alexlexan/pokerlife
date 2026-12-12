// web/src/features/edit-nickname/lib/nickname-error.test.ts
import { describe, it, expect } from "vitest";
import { ApiError } from "@/lib/api";
import { nicknameErrorKey } from "./nickname-error";

describe("nicknameErrorKey", () => {
  it("rule errors map to their own key", () => {
    expect(nicknameErrorKey("too_short")).toBe("nickname.errors.too_short");
  });
  it("API errors map by code", () => {
    expect(nicknameErrorKey(new ApiError(409, "nickname_taken"))).toBe("nickname.errors.taken");
    expect(nicknameErrorKey(new ApiError(429, "nickname_cooldown"))).toBe("nickname.errors.cooldown");
    expect(nicknameErrorKey(new ApiError(400, "profane"))).toBe("nickname.errors.profane");
  });
  it("anything else is a generic error", () => {
    expect(nicknameErrorKey(new Error("network"))).toBe("nickname.errors.generic");
  });
});
