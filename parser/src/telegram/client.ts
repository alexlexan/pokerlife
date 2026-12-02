import { TelegramClient } from "teleproto";
import { StringSession } from "teleproto/sessions";
import { getConfig, setConfig } from "../lib/api";

const CONFIG_KEY = "tg_session";
const RETRY_INTERVAL_MS = 30_000;
const MAX_RETRIES = 20; // ~10 minutes of retries

let _client: TelegramClient | null = null;

async function loadSessionString(): Promise<string> {
  const fromDb = await getConfig(CONFIG_KEY);
  if (fromDb) return fromDb;

  const fromEnv = process.env.TG_SESSION_INIT ?? "";
  if (fromEnv) {
    console.log("[tg] No session in DB, using TG_SESSION_INIT from env");
    return fromEnv;
  }

  return "";
}

async function saveSessionString(session: string): Promise<void> {
  try {
    await setConfig(CONFIG_KEY, session);
  } catch (err) {
    console.error("[tg] Failed to save session to DB:", err);
  }
}

/**
 * Returns a connected TelegramClient.
 * If no session is available, retries every 30s instead of exiting —
 * avoids crash loop when waiting for `npm run auth` to run.
 */
export async function getTelegramClient(opts: { retries?: number } = {}): Promise<TelegramClient> {
  if (_client?.connected) return _client;
  const maxRetries = opts.retries ?? MAX_RETRIES;

  const apiId = parseInt(process.env.TELEGRAM_API_ID!);
  const apiHash = process.env.TELEGRAM_API_HASH!;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const sessionString = await loadSessionString();

    if (!sessionString) {
      console.warn(`[tg] No session available (attempt ${attempt + 1}/${maxRetries}). Run: npm run auth`);
      if (attempt + 1 >= maxRetries) break;
      await new Promise((r) => setTimeout(r, RETRY_INTERVAL_MS));
      continue;
    }

    const session = new StringSession(sessionString);
    _client = new TelegramClient(session, apiId, apiHash, {
      connectionRetries: 5,
    });

    try {
      await _client.connect();
      const updated = _client.session.save() as unknown as string;
      await saveSessionString(updated);
      return _client;
    } catch (err) {
      console.error(`[tg] Connection failed (attempt ${attempt + 1}/${maxRetries}):`, err);
      _client = null;
      if (attempt + 1 >= maxRetries) break;
      await new Promise((r) => setTimeout(r, RETRY_INTERVAL_MS));
    }
  }

  throw new Error("[tg] Failed to connect after maximum retries");
}

export async function saveCurrentSession(): Promise<void> {
  if (!_client) return;
  const updated = _client.session.save() as unknown as string;
  await saveSessionString(updated);
}

export async function disconnectTelegram(): Promise<void> {
  if (_client?.connected) {
    await _client.disconnect();
  }
}

/** One-shot CLI use: disconnect AND stop the client's update loop, so the process can exit. */
export async function destroyTelegram(): Promise<void> {
  if (!_client) return;
  const c = _client;
  _client = null;
  await c.destroy();
}
