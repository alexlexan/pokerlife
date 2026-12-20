/**
 * Every GA4 event the site sends, with its params. The only list of events: a new one is added here first.
 * Params carry ids, types and numbers only — never email, nickname, name or free text.
 */
export type AnalyticsEvents = {
  login: { method: "google" | "telegram" };
  like_post: { post_id: string; liked: boolean };
  comment: { post_id: string };
  comment_reaction: { post_id: string; on: boolean };
  subscribe: { target_type: "player" | "media" | "stream"; target_id: string };
  toggle_notify: { on: boolean };
  notification_settings: Record<string, never>;
  share: { method: "copy_link"; content_type: "calculator"; item_id: string };
  invite: { method: "copy" | "telegram" | "x" | "whatsapp" };
  daily_checkin: Record<string, never>;
  /** a guest opened the points popover or pressed «+15» / «Войти и забрать» (then goes to sign-in) */
  guest_points: { action: "open" | "claim"; place: "header" | "popover" | "menu" };
  take_quest: { quest_id: string };
  spend_virtual_currency: { item_name: string; virtual_currency_name: "points"; value?: number };
  equip_item: { item_id: string; slot: string };
  profile_update: { field: "nickname" | "avatar" };
  link_account: { provider: "telegram" };
  place_prediction: { market_id: string; value: number };
  quiz_complete: { quiz_id: string; score: number; total: number };
};

export type EventName = keyof AnalyticsEvents;
export type Track = <E extends EventName>(name: E, params: AnalyticsEvents[E]) => void;
type Send = (command: "event", name: string, params: object) => void;

/** `track` bound to a GA id and a sender; no id → a no-op. Analytics never breaks the action, so errors are dropped. */
export const makeTrack =
  (gaId: string | undefined, send: Send): Track =>
  (name, params) => {
    if (!gaId) return;
    try {
      send("event", name, params);
    } catch {
      // a blocked or missing gtag must not reach the caller
    }
  };
