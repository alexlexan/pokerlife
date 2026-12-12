// api/src/lib/telegram/verify.ts — checks Telegram Login Widget data
// (https://core.telegram.org/widgets/login#checking-authorization). Only the API holds TELEGRAM_BOT_TOKEN.
import { createHash, createHmac, timingSafeEqual } from "crypto";
import { z } from "zod";

export interface TelegramUser {
  /** Telegram user id as a decimal string. */
  id: string;
  firstName: string;
  lastName: string | null;
  username: string | null;
  photoUrl: string | null;
  /** Unix seconds. */
  authDate: number;
}

/** Sign-in (POST /auth/telegram) accepts widget data up to 24 h old, as Telegram suggests. */
export const SIGN_IN_MAX_AGE_SEC = 24 * 60 * 60;
/** Linking to a signed-in account (POST /me/accounts/telegram) wants fresh data: 10 min. */
export const LINK_MAX_AGE_SEC = 10 * 60;
const MAX_FUTURE_SEC = 5 * 60;

/** Widget values arrive as strings or numbers (or booleans for flags); the check string uses their text. */
const scalar = z.union([z.string().max(1024), z.number(), z.boolean()]).transform(String);
const digits = scalar.pipe(z.string().regex(/^\d{1,20}$/));

/** Body of POST /auth/telegram and POST /me/accounts/telegram: the widget's fields; unknown ones are kept for the hash. */
export const telegramBody = z
  .object({
    id: digits,
    first_name: scalar,
    last_name: scalar.optional(),
    username: scalar.optional(),
    photo_url: scalar.optional(),
    auth_date: digits,
    hash: scalar.pipe(z.string().regex(/^[0-9a-f]{64}$/i)),
  })
  .catchall(scalar);

/** The checked user, or null when the hash, the age or the fields are wrong. */
export function verifyTelegramAuth(
  data: Record<string, string>,
  botToken: string,
  now = Date.now(),
  maxAgeSec = SIGN_IN_MAX_AGE_SEC,
): TelegramUser | null {
  const { hash, ...fields } = data;
  if (!botToken || !hash || !/^[0-9a-f]{64}$/i.test(hash) || !fields.id || !fields.auth_date) return null;

  const check = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join("\n");
  const secret = createHash("sha256").update(botToken).digest();
  const expected = createHmac("sha256", secret).update(check).digest();
  if (!timingSafeEqual(expected, Buffer.from(hash, "hex"))) return null;

  const authDate = Number(fields.auth_date);
  const nowSec = Math.floor(now / 1000);
  if (!Number.isFinite(authDate) || nowSec - authDate > maxAgeSec || authDate - nowSec > MAX_FUTURE_SEC) return null;

  return {
    id: fields.id,
    firstName: fields.first_name ?? "",
    lastName: fields.last_name || null,
    username: fields.username || null,
    photoUrl: fields.photo_url || null,
    authDate,
  };
}

/** «First Last», trimmed — the profile name of a Telegram sign-up; each part ≤ 64 characters, the whole ≤ 128. */
export function telegramName(u: Pick<TelegramUser, "firstName" | "lastName">): string {
  const part = (v: string | null) => (v ?? "").trim().slice(0, 64);
  return [part(u.firstName), part(u.lastName)].filter(Boolean).join(" ").slice(0, 128);
}

/** TELEGRAM_BOT_TOKEN, or null when Telegram is off. */
export function telegramBotToken(): string | null {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || null;
}

/** The bot's public numeric id — the token's part before ':' — or null when the token is unset or malformed. */
export function telegramBotId(): string | null {
  const m = /^(\d{1,20}):\S+$/.exec(telegramBotToken() ?? "");
  return m ? m[1] : null;
}
