import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions";
import * as fs from "fs";
import * as path from "path";

const SESSION_FILE = path.join(process.cwd(), "session.txt");

function loadSession(): string {
  try {
    return fs.readFileSync(SESSION_FILE, "utf-8").trim();
  } catch {
    return "";
  }
}

function saveSession(session: string) {
  fs.writeFileSync(SESSION_FILE, session, "utf-8");
}

let _client: TelegramClient | null = null;

export async function getTelegramClient(): Promise<TelegramClient> {
  if (_client?.connected) return _client;

  const apiId = parseInt(process.env.TELEGRAM_API_ID!);
  const apiHash = process.env.TELEGRAM_API_HASH!;
  const session = new StringSession(loadSession());

  _client = new TelegramClient(session, apiId, apiHash, {
    connectionRetries: 5,
  });

  await _client.connect();

  // Save updated session string
  saveSession(_client.session.save() as unknown as string);

  return _client;
}

export async function disconnectTelegram() {
  if (_client?.connected) {
    await _client.disconnect();
  }
}
