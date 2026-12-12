// web/src/entities/viewer/lib/nickname.ts — same rules as api/src/lib/profile/nickname.ts (minus profanity, API-only).
export const NICKNAME_MAX = 20;

const RESERVED = new Set([
  "admin", "administrator", "moderator", "mod", "support", "root", "system", "editor", "anon", "anonymous", "me",
]);

export type NicknameError = "too_short" | "too_long" | "bad_chars" | "must_start_with_letter" | "reserved" | "profane";
export type NicknameCheck = { ok: true; nickname: string } | { ok: false; error: NicknameError };

export const checkNickname = (raw: string): NicknameCheck => {
  const v = raw.trim().toLowerCase();
  if (v.length < 3) return { ok: false, error: "too_short" };
  if (v.length > NICKNAME_MAX) return { ok: false, error: "too_long" };
  if (!/^[a-z0-9_]+$/.test(v)) return { ok: false, error: "bad_chars" };
  if (!/^[a-z]/.test(v)) return { ok: false, error: "must_start_with_letter" };
  if (RESERVED.has(v) || v.startsWith("pokerlife")) return { ok: false, error: "reserved" };
  return { ok: true, nickname: v };
};
