/** GET /me/notifications — the «Уведомления» card. */
export const NOTIFICATIONS_KEY = ["me", "notifications"] as const;
/** GET /notifications/config — the server's channels (VAPID key, Telegram bot). */
export const NOTIFICATIONS_CONFIG_KEY = ["notifications", "config"] as const;
/** PATCH /me/notifications (the switches and the locale sync): concurrent patches settle into the cache once. */
export const PATCH_NOTIFICATIONS_KEY = ["me", "notifications", "patch"] as const;
/** localStorage: the session user id (session.user.id) that turned push on in this browser. */
export const PUSH_OWNER_KEY = "pl-push-owner";
