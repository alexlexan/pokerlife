// Google sign-in leaves the page, so `login` is sent after the return: the sign-in view stores the method here and
// LoginTracker takes it once the session is there. Telegram goes the same way (it reloads the page too).
type Method = "google" | "telegram";
const KEY = "pl_login_method";

export const rememberLoginMethod = (method: Method, store: Storage | undefined = globalThis.sessionStorage) => {
  try {
    store?.setItem(KEY, method);
  } catch {
    // private mode, quota: no login event, nothing else breaks
  }
};

export const takeLoginMethod = (store: Storage | undefined = globalThis.sessionStorage): Method | null => {
  try {
    const v = store?.getItem(KEY) ?? null;
    store?.removeItem(KEY);
    return v === "google" || v === "telegram" ? v : null;
  } catch {
    return null;
  }
};
