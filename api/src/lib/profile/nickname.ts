// api/src/lib/profile/nickname.ts — nickname rules (shared with the web: web/src/entities/viewer/lib/nickname.ts).
// A nickname is a free display name («Иван Петров», «PokerFox_7»): shown as typed, unique by its key.
import { isProfane } from "../profanity";

export const NICKNAME_MIN = 3;
export const NICKNAME_MAX = 24;
export const NICKNAME_COOLDOWN_DAYS = 30;

const RESERVED = new Set([
  "admin", "administrator", "moderator", "mod", "support", "root", "system", "editor", "anon", "anonymous", "me",
]);

export type NicknameError = "too_short" | "too_long" | "bad_chars" | "must_start_with_letter" | "reserved" | "profane";
export type NicknameCheck = { ok: true; nickname: string; key: string } | { ok: false; error: NicknameError };

/** The uniqueness key: lower case, ё → е, without spaces, «_», «-», «.» («Иван Петров» = «иван_петров»). */
export function nicknameKey(s: string): string {
  return s.toLowerCase().replace(/ё/g, "е").replace(/[\s_.-]+/g, "");
}

/** Normalizes (trim, single spaces, case kept) and validates a nickname. */
export function checkNickname(raw: string): NicknameCheck {
  const v = raw.trim().replace(/\s+/g, " ");
  if (v.length < NICKNAME_MIN) return { ok: false, error: "too_short" };
  if (v.length > NICKNAME_MAX) return { ok: false, error: "too_long" };
  if (!/^[a-zA-Zа-яА-ЯёЁ0-9 _.-]+$/.test(v)) return { ok: false, error: "bad_chars" };
  if (!/^[a-zA-Zа-яА-ЯёЁ]/.test(v)) return { ok: false, error: "must_start_with_letter" };
  const key = nicknameKey(v);
  if (RESERVED.has(key) || key.startsWith("pokerlife") || key.startsWith("pokerloop")) return { ok: false, error: "reserved" };
  if (v.split(/[ _.-]+/).some((w) => w && isProfane(w)) || isProfane(key)) return { ok: false, error: "profane" };
  return { ok: true, nickname: v, key };
}

/** When the next change is allowed; null = allowed now (never changed, or the 30 days have passed). */
export function nicknameChangeAvailableAt(changedAt: Date | null, now: Date): Date | null {
  if (!changedAt) return null;
  const next = new Date(changedAt.getTime() + NICKNAME_COOLDOWN_DAYS * 86_400_000);
  return next > now ? next : null;
}
