import type { TelegramWidgetUser } from "../model/telegram-user";

/**
 * Telegram login without the embedded widget button: the widget's `data-onauth` makes telegram-widget.js `eval`
 * the callback, which our CSP forbids. A bare script tag initialises no widget (no eval); we only call
 * `Telegram.Login.auth`, which opens the oauth.telegram.org popup and returns the signed user to a JS callback.
 */
type TelegramLoginApi = {
  auth: (options: { bot_id: string; request_access?: "write"; lang?: string }, callback: (user: unknown) => void) => void;
};

const SRC = "https://telegram.org/js/telegram-widget.js?22";

let loading: Promise<TelegramLoginApi> | null = null;

/** Telegram.Login once the script has loaded, else undefined. */
export const loginApi = () => (window as unknown as { Telegram?: { Login?: TelegramLoginApi } }).Telegram?.Login;

/** Loads telegram-widget.js once per page (later calls share the promise); a failed load can be retried. */
export const loadTelegramLogin = (): Promise<TelegramLoginApi> => {
  const ready = loginApi();
  if (ready) return Promise.resolve(ready);
  loading ??= new Promise<TelegramLoginApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SRC;
    script.async = true;
    script.onload = () => {
      const api = loginApi();
      if (api) resolve(api);
      else reject(new Error("Telegram.Login missing"));
    };
    script.onerror = () => reject(new Error("telegram-widget.js failed to load"));
    document.head.appendChild(script);
  }).catch((e: unknown) => {
    loading = null;
    throw e;
  });
  return loading;
};

/** The popup's answer: the signed user exactly as Telegram sent it (the hash covers it), or null when cancelled. */
export const telegramAuthResult = (user: unknown): TelegramWidgetUser | null => {
  if (!user || typeof user !== "object") return null;
  const u = user as Partial<TelegramWidgetUser>;
  return u.id && u.auth_date && u.hash ? (user as TelegramWidgetUser) : null;
};
