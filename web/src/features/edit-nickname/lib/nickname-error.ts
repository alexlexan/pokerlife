// web/src/features/edit-nickname/lib/nickname-error.ts
import { ApiError } from "@/lib/api";
import type { NicknameError } from "@/entities/viewer";

const RULES: NicknameError[] = ["too_short", "too_long", "bad_chars", "must_start_with_letter", "reserved", "profane"];

/** i18n key (namespace "me") for a client rule error or a failed PATCH /me/profile. */
export const nicknameErrorKey = (e: NicknameError | unknown): string => {
  if (typeof e === "string" && RULES.includes(e as NicknameError)) return `nickname.errors.${e}`;
  if (e instanceof ApiError) {
    if (e.code === "nickname_taken") return "nickname.errors.taken";
    if (e.code === "nickname_cooldown") return "nickname.errors.cooldown";
    if (e.code && RULES.includes(e.code as NicknameError)) return `nickname.errors.${e.code}`;
  }
  return "nickname.errors.generic";
};
