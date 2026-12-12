// api/src/contracts/accounts.ts — linked accounts: POST /auth/telegram (routes/auth.ts), /me/accounts (routes/me-accounts.ts).
import { z } from "zod";
import { str } from "./common";

export const telegramAuthSchema = z.object({
  id: z.string().describe("Telegram user id (decimal string): the API token's `sub` with provider telegram"),
  name: z.string().describe("first_name + last_name, trimmed"),
  username: str.describe("Without @"),
  photoUrl: str,
});
