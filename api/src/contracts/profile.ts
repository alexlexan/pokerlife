// api/src/contracts/profile.ts — the signed-in user's own profile (/me/profile).
import { z } from "zod";

export const myProfileSchema = z.object({
  nickname: z.string().nullable(),
  name: z.string().nullable().describe("Shown to others: nickname, else the moderated Google name"),
  image: z.string().nullable().describe("Shown to others: uploaded avatar, else the Google picture"),
  hasCustomAvatar: z.boolean(),
  email: z.string().nullable().describe("null for a Telegram-only user"),
  memberSince: z.string().describe("ISO date of registration"),
  nicknameChangeAvailableAt: z.string().nullable().describe("ISO; null = the nickname can be changed now"),
});
