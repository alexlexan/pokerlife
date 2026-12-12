// api/src/contracts/accounts.ts — linked accounts: POST /auth/telegram (routes/auth.ts), /me/accounts (routes/me-accounts.ts).
import { z } from "zod";
import { str } from "./common";

export const telegramAuthSchema = z.object({
  id: z.string().describe("Telegram user id (decimal string): the API token's `sub` with provider telegram"),
  name: z.string().describe("first_name + last_name, trimmed"),
  username: str.describe("Without @"),
  photoUrl: str,
});

export const telegramConfigSchema = z.object({
  botId: z
    .string()
    .nullable()
    .describe("Numeric bot id (TELEGRAM_BOT_TOKEN before ':') for Telegram.Login.auth; null when Telegram is off"),
});

export const accountsSchema = z.object({
  google: z.object({ email: str }).nullable().describe("The sign-in Google account; null for a Telegram-only user (no unlink)"),
  telegram: z
    .object({ username: str.describe("Without @"), name: str.describe("The profile name (User.name)") })
    .nullable()
    .describe("Sign-in and the bot"),
  x: z.object({ username: str.describe("Without @") }).nullable().describe("Shown on the profile only"),
});
