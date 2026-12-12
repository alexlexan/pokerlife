import { apiBase } from "./api-url";
import type { TelegramConfig } from "@/types/api";

/**
 * The Telegram bot id for our Telegram buttons (GET /auth/telegram/config: the part of the api's TELEGRAM_BOT_TOKEN
 * before ':'), or null when Telegram is off or the API is unreachable — the buttons then hide. Server-side, cached
 * 5 minutes, so setting the token on the api is the only switch.
 */
export async function fetchTelegramBotId(base: string = apiBase(true), fetchImpl: typeof fetch = fetch): Promise<string | null> {
  try {
    const res = await fetchImpl(`${base}/auth/telegram/config`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(5_000),
    } as RequestInit);
    if (!res.ok) return null;
    const { botId } = (await res.json()) as Partial<TelegramConfig>;
    return typeof botId === "string" && /^\d{1,20}$/.test(botId) ? botId : null;
  } catch {
    return null;
  }
}
