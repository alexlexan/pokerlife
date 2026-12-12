// api/src/lib/notify/telegram.ts — notifications through the login bot (TELEGRAM_BOT_TOKEN): Bot API sendMessage.
// The login asks request_access "write", so the bot may write to any user with a telegramId (no /start needed).
import { escapeHtml } from "./texts";

export type Message = { title: string; body: string | null; url: string };
/** blocked = the user blocked the bot / the chat is unknown: the dispatcher turns the channel off. */
export type TelegramResult = "ok" | "blocked" | "error";

let tgFetch: typeof fetch = (...args) => fetch(...args);
/** For tests: null restores the real fetch. */
export function setTelegramFetch(f: typeof fetch | null) {
  tgFetch = f ?? ((...args) => fetch(...args));
}

export const telegramText = (m: Message): string =>
  `<b>${escapeHtml(m.title)}</b>${m.body ? `\n${escapeHtml(m.body)}` : ""}\n\n${escapeHtml(m.url)}`;

export async function sendTelegram(token: string, chatId: string, m: Message): Promise<TelegramResult> {
  try {
    const r = await tgFetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId, text: telegramText(m), parse_mode: "HTML", link_preview_options: { is_disabled: false, url: m.url },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (r.ok) return "ok";
    const description = await r.json().then((j) => String((j as { description?: unknown }).description ?? ""), () => "");
    if (r.status === 403 || (r.status === 400 && /chat not found/i.test(description))) return "blocked";
    console.warn(`[notify] telegram sendMessage → ${r.status} ${description}`);
    return "error";
  } catch (e) {
    console.warn("[notify] telegram sendMessage failed:", e instanceof Error ? e.message : e);
    return "error";
  }
}

const USERNAME_RETRY_MS = 10 * 60_000;
let botUsername: { token: string; username: string | null; at: number } | null = null;

/** The bot's @username (Bot API getMe, cached per token; a failure is retried after 10 min). Null when unknown. */
export async function telegramBotUsername(token: string): Promise<string | null> {
  const now = Date.now();
  if (botUsername?.token === token && (botUsername.username || now - botUsername.at < USERNAME_RETRY_MS)) return botUsername.username;
  let username: string | null = null;
  try {
    const r = await tgFetch(`https://api.telegram.org/bot${token}/getMe`, { signal: AbortSignal.timeout(3_000) });
    const j = (await r.json()) as { ok?: boolean; result?: { username?: unknown } };
    if (j.ok && typeof j.result?.username === "string") username = j.result.username;
  } catch (e) {
    console.warn("[notify] telegram getMe failed:", e instanceof Error ? e.message : e);
  }
  botUsername = { token, username, at: now };
  return username;
}

/** For tests. */
export function resetBotUsername() {
  botUsername = null;
}
