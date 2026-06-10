/**
 * Run once to authenticate with Telegram and save the session.
 * Usage: npm run auth
 */
import "dotenv/config";
import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions";
import * as readline from "readline";
import * as fs from "fs";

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
  fs.writeFileSync("session.txt", session);
  console.log("\n✅ Session saved to session.txt");
  console.log("You can now run: npm run dev");

  await client.disconnect();
  rl.close();
}

main();
