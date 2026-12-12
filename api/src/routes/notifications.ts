// api/src/routes/notifications.ts — GET /notifications/config (public): what the «Уведомления» card can offer.
import { Router } from "express";
import type { z } from "zod";
import { asyncHandler } from "../lib/asyncHandler";
import { vapidConfig } from "../lib/notify/config";
import { telegramBotUsername } from "../lib/notify/telegram";
import { telegramBotToken } from "../lib/telegram/verify";
import type { notificationsConfigSchema } from "../contracts/notifications";

const router = Router();

// GET /notifications/config → {vapidPublicKey, telegram, telegramBot}
router.get("/config", asyncHandler(async (_req, res) => {
  const token = telegramBotToken();
  const body: z.infer<typeof notificationsConfigSchema> = {
    vapidPublicKey: vapidConfig()?.publicKey ?? null,
    telegram: token !== null,
    telegramBot: token ? await telegramBotUsername(token) : null,
  };
  res.json(body);
}));

export default router;
