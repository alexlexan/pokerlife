/**
 * Run once to authenticate with Telegram and save the session to DB.
 * Usage: npm run auth
 *
 * Requires in .env: TELEGRAM_API_ID, TELEGRAM_API_HASH, API_URL, SYNC_SECRET
 */
import "dotenv/config";
import { TelegramClient } from "teleproto";
import { StringSession } from "teleproto/sessions";
import * as readline from "readline";
import { setConfig } from "./lib/api";

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q: string) => new Promise<string>((r) => rl.question(q, r));

async function main() {
  const apiId = parseInt(process.env.TELEGRAM_API_ID!);
  const apiHash = process.env.TELEGRAM_API_HASH!;

  if (!apiId || !apiHash) {
    console.error("Set TELEGRAM_API_ID and TELEGRAM_API_HASH in .env");
    process.exit(1);
  }

  const client = new TelegramClient(new StringSession(""), apiId, apiHash, {
    connectionRetries: 3,
  });

  await client.start({
    phoneNumber: async () => ask("Phone number (with country code, e.g. +7999...): "),
    password: async () => ask("2FA password (leave empty if none): "),
    phoneCode: async () => ask("Code from Telegram: "),
    onError: (err) => console.error(err),
  });

  const session = client.session.save() as unknown as string;

  console.log("\n✅ Authenticated");
  console.log("Session string (for TG_SESSION_INIT env var if needed):");
  console.log(session);

  try {
    await setConfig("tg_session", session);
    console.log("\n✅ Session saved to DB via API");
  } catch (err) {
    console.error("\n❌ Could not save session to DB:", err);
    console.error("Set TG_SESSION_INIT env var manually with the session string above.");
  }

  await client.disconnect();
  rl.close();
}

main();
