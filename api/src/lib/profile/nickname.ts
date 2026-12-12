// api/src/lib/profile/nickname.ts — nickname rules (shared with the web: web/src/entities/viewer/lib/nickname.ts).
import { isProfane } from "../profanity";

export const NICKNAME_MIN = 3;
export const NICKNAME_MAX = 20;
export const NICKNAME_COOLDOWN_DAYS = 30;

const RESERVED = new Set([
  "admin", "administrator", "moderator", "mod", "support", "root", "system", "editor", "anon", "anonymous", "me",
]);

export type NicknameError = "too_short" | "too_long" | "bad_chars" | "must_start_with_letter" | "reserved" | "profane";
export type NicknameCheck = { ok: true; nickname: string } | { ok: false; error: NicknameError };

/** Normalizes (trim, lower-case) and validates a nickname. */
export function checkNickname(raw: string): NicknameCheck {
  const v = raw.trim().toLowerCase();
  if (v.length < NICKNAME_MIN) return { ok: false, error: "too_short" };
  if (v.length > NICKNAME_MAX) return { ok: false, error: "too_long" };
  if (!/^[a-z0-9_]+$/.test(v)) return { ok: false, error: "bad_chars" };
  if (!/^[a-z]/.test(v)) return { ok: false, error: "must_start_with_letter" };
  if (RESERVED.has(v) || v.startsWith("pokerlife")) return { ok: false, error: "reserved" };
  if (v.split("_").some((part) => part && isProfane(part)) || isProfane(v)) return { ok: false, error: "profane" };
  return { ok: true, nickname: v };
}

/** When the next change is allowed; null = allowed now (never changed, or the 30 days have passed). */
export function nicknameChangeAvailableAt(changedAt: Date | null, now: Date): Date | null {
  if (!changedAt) return null;
  const next = new Date(changedAt.getTime() + NICKNAME_COOLDOWN_DAYS * 86_400_000);
  return next > now ? next : null;
}
