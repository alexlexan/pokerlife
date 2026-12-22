// api/src/lib/tgNews/bot.ts — Bot API calls for channel messages. Never throws: the outcome tells the publisher what is safe next.
import type { ChannelMessage } from "./message";

export type BotResult =
  | { status: "ok"; messageId: number | null }
  /** The message is not in the channel (deleted by hand). */
  | { status: "gone" }
  /** Bad token, the bot is not in the channel or has no rights: nothing was done, and no post can go through. */
  | { status: "unavailable"; error: string }
  /** Telegram refused, or was never reached: safe to repeat. */
  | { status: "error"; error: string; retryAfterMs: number }
  /** No answer: it may have worked. */
  | { status: "unknown"; error: string };

let botFetch: typeof fetch = (...args) => fetch(...args);
/** For tests: null restores the real fetch. */
export function setBotFetch(f: typeof fetch | null) {
  botFetch = f ?? ((...args) => fetch(...args));
}

/** The connection was never made, so the request did not arrive. */
const NOT_SENT = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "UND_ERR_CONNECT_TIMEOUT"]);

async function call(token: string, method: string, body: Record<string, unknown>): Promise<BotResult> {
  try {
    const r = await botFetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    const j = (await r.json().catch(() => null)) as
      | { ok?: boolean; result?: { message_id?: number } | true; description?: string; parameters?: { retry_after?: number } }
      | null;
    if (r.ok && j?.ok) return { status: "ok", messageId: typeof j.result === "object" ? j.result.message_id ?? null : null };
    const error = `${method} → ${r.status} ${j?.description ?? ""}`.trim();
    if (r.ok) return { status: "unknown", error };
    if (/message is not modified/i.test(error)) return { status: "ok", messageId: null };
    if (/message to (edit|delete) not found|MESSAGE_ID_INVALID/i.test(error)) return { status: "gone" };
    if ([401, 403, 404].includes(r.status) || /chat not found|not enough rights|administrator rights|need to be admin|CHAT_ADMIN_REQUIRED|CHAT_WRITE_FORBIDDEN/i.test(error))
      return { status: "unavailable", error };
    // a gateway error says nothing about whether Telegram handled the request
    if (r.status >= 500) return { status: "unknown", error };
    return { status: "error", error, retryAfterMs: (j?.parameters?.retry_after ?? 0) * 1000 };
  } catch (e) {
    const code = (e as { cause?: { code?: string } })?.cause?.code;
    // no URL in the message: it holds the token
    const error = `${method}: ${code ?? (e instanceof Error ? e.name : "failed")}`;
    return code && NOT_SENT.has(code) ? { status: "error", error, retryAfterMs: 0 } : { status: "unknown", error };
  }
}

const content = (m: ChannelMessage) => ({
  text: m.html,
  parse_mode: "HTML",
  // the image as a big preview above the text: a photo caption holds 1024 characters, a message 4096
  link_preview_options: m.image ? { url: m.image, prefer_large_media: true, show_above_text: true } : { is_disabled: true },
});

export const sendMessage = (token: string, chat: string, m: ChannelMessage) => call(token, "sendMessage", { chat_id: chat, ...content(m) });
export const editMessage = (token: string, chat: string, messageId: number, m: ChannelMessage) =>
  call(token, "editMessageText", { chat_id: chat, message_id: messageId, ...content(m) });
export const deleteMessage = (token: string, chat: string, messageId: number) =>
  call(token, "deleteMessage", { chat_id: chat, message_id: messageId });
