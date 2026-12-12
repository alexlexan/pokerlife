/** GET /me/notifications — the «Уведомления» card. */
export const NOTIFICATIONS_KEY = ["me", "notifications"] as const;
/** GET /notifications/config — the server's channels (VAPID key, Telegram bot). */
export const NOTIFICATIONS_CONFIG_KEY = ["notifications", "config"] as const;
/** The «Подписки» tab's list (features/subscribe MY_FOLLOWS_KEY): a bell changed here refreshes it. */
export const MY_FOLLOWS_KEY = ["me", "subscriptions"] as const;
