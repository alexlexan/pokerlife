import { ApiError } from "@/lib/api";

/** A linkable account (Google can't be linked or unlinked here). */
export type LinkProvider = "telegram" | "x";

const KEYS: Record<string, string> = {
  invalid_telegram: "errors.invalidTelegram",
  telegram_off: "errors.telegramOff",
  last_login: "errors.lastLogin",
  current_login: "errors.currentLogin",
  x_failed: "errors.xFailed",
  x_off: "errors.xOff",
  cancelled: "errors.cancelled",
};

/** Message key under `me.accounts` for an API / X-callback error code; unknown codes get the generic one. */
export const accountErrorKey = (code: string | null, provider: LinkProvider): string => {
  if (code === "account_taken") return provider === "x" ? "errors.takenX" : "errors.takenTelegram";
  return (code && KEYS[code]) || "errors.generic";
};

/** The API error code of a failed request, or null. */
export const errorCode = (e: unknown): string | null => (e instanceof ApiError ? e.code : null);
