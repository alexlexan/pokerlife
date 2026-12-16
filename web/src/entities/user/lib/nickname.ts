// web/src/entities/user/lib/nickname.ts — same rules as api/src/lib/profile/nickname.ts (minus profanity, API-only).
export const NICKNAME_MAX = 24;

const RESERVED = new Set([
  "admin", "administrator", "moderator", "mod", "support", "root", "system", "editor", "anon", "anonymous", "me",
]);

export type NicknameError = "too_short" | "too_long" | "bad_chars" | "must_start_with_letter" | "reserved" | "profane";
export type NicknameCheck = { ok: true; nickname: string; key: string } | { ok: false; error: NicknameError };

/** The uniqueness key: lower case, ё → е, without spaces, «_», «-», «.». */
export const nicknameKey = (s: string): string => s.toLowerCase().replace(/ё/g, "е").replace(/[\s_.-]+/g, "");

export const checkNickname = (raw: string): NicknameCheck => {
  const v = raw.trim().replace(/\s+/g, " ");
  if (v.length < 3) return { ok: false, error: "too_short" };
  if (v.length > NICKNAME_MAX) return { ok: false, error: "too_long" };
  if (!/^[a-zA-Zа-яА-ЯёЁ0-9 _.-]+$/.test(v)) return { ok: false, error: "bad_chars" };
  if (!/^[a-zA-Zа-яА-ЯёЁ]/.test(v)) return { ok: false, error: "must_start_with_letter" };
  const key = nicknameKey(v);
  if (RESERVED.has(key) || key.startsWith("pokerlife") || key.startsWith("pokerloop")) return { ok: false, error: "reserved" };
  return { ok: true, nickname: v, key };
};
