// api/src/contracts/notifications.ts — the «Уведомления» card on /me: GET /notifications/config (routes/notifications.ts),
// GET/PATCH /me/notifications, /me/push-subscriptions, POST /me/notifications/test (routes/me-notifications.ts).
import { z } from "zod";
import { str } from "./common";
import { followItemSchema } from "./follows";

export const notificationsConfigSchema = z.object({
  vapidPublicKey: str.describe("VAPID public key for PushManager.subscribe; null = browser push is off on the server"),
  telegram: z.boolean().describe("The bot can send (TELEGRAM_BOT_TOKEN set)"),
  telegramBot: str.describe("The bot's @username without @ (getMe, cached); null when off or unknown"),
});

export const notificationLocaleSchema = z.enum(["ru", "en"]);

export const notificationSettingsSchema = z.object({
  telegram: z.boolean(),
  push: z.boolean(),
  streams: z.boolean().describe("«Стримы»: a followed channel / player went live (bell per subscription)"),
  news: z.boolean().describe("«Новости»: new posts of followed players / media (bell per subscription)"),
  bigResults: z.boolean().describe("A followed player's top-3 or $100 000+ cash, even with the bell off"),
  quietFrom: z.int().describe("Quiet hours start, minutes from local midnight (0..1439)"),
  quietTo: z.int().describe("Quiet hours end (exclusive); equal to quietFrom = no quiet hours"),
  timezone: z.string().describe("IANA zone the quiet hours are in"),
  locale: notificationLocaleSchema.describe("Language of the notifications (User.locale)"),
});

export const notificationChannelsSchema = z.object({
  telegram: z.object({
    available: z.boolean().describe("The server has the bot"),
    linked: z.boolean().describe("The user has Telegram linked (needed to receive)"),
    blocked: z.boolean().describe("The user blocked the bot: `telegram` was switched off; switching it on clears this"),
  }),
  push: z.object({
    available: z.boolean().describe("The server has VAPID keys"),
    devices: z.int().describe("Subscribed browsers of the user"),
  }),
});

export const myNotificationsSchema = z.object({
  settings: notificationSettingsSchema,
  channels: notificationChannelsSchema,
  streams: z
    .array(followItemSchema)
    .describe("Followed channels and players with an active channel: live first, then newest; `id` + `notify` = the bell (PATCH /subscriptions/:id)"),
  news: z.array(followItemSchema).describe("Followed players and media, newest first"),
});

/** PATCH /me/notifications body (every field optional). */
export const notificationSettingsPatchSchema = z.object({
  telegram: z.boolean().optional(),
  push: z.boolean().optional(),
  streams: z.boolean().optional(),
  news: z.boolean().optional(),
  bigResults: z.boolean().optional(),
  quietFrom: z.int().min(0).max(1439).optional(),
  quietTo: z.int().min(0).max(1439).optional(),
  timezone: z.string().min(1).max(64).optional(),
  locale: notificationLocaleSchema.optional(),
});

export const pushDevicesSchema = z.object({ devices: z.int().describe("Subscribed browsers of the user after the change") });

export const channelResultSchema = z
  .enum(["ok", "off", "blocked", "error"])
  .describe("off = not usable (server env, switch off, nothing linked / no device); blocked = bot blocked / devices gone");

export const notificationTestSchema = z.object({
  telegram: channelResultSchema,
  push: channelResultSchema,
  /** The push service's answer when push failed, e.g. «403: invalid JWT». */
  pushError: z.string().optional(),
});
