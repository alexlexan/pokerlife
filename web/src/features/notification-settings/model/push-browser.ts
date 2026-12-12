// This browser's push subscription (service worker /sw.js + PushManager) and the API calls about it.
import { apiFetchWithError } from "@/lib/api";
import type { NotificationLocale, PushDevices } from "@/types/api";
import { PUSH_OWNER_KEY } from "./keys";

export const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export const currentSubscription = async (): Promise<PushSubscription | null> => {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
};

/** POST /me/push-subscriptions (upsert by endpoint; the device moves to this user). */
export const postDevice = (sub: PushSubscription, token: string | undefined, locale: NotificationLocale) => {
  const { endpoint, keys } = sub.toJSON();
  const body = { endpoint, keys: { p256dh: keys?.p256dh, auth: keys?.auth }, locale };
  return apiFetchWithError<PushDevices>("/me/push-subscriptions", token, { method: "POST", body: JSON.stringify(body) });
};

/** DELETE /me/push-subscriptions {endpoint}. */
export const deleteDevice = (endpoint: string, token: string | undefined) =>
  apiFetchWithError<PushDevices>("/me/push-subscriptions", token, { method: "DELETE", body: JSON.stringify({ endpoint }) });

const storage = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null; // storage blocked
  }
};

export const pushOwner = (): string | null => storage()?.getItem(PUSH_OWNER_KEY) ?? null;
export const setPushOwner = (userId: string | null) => {
  if (userId) storage()?.setItem(PUSH_OWNER_KEY, userId);
  else storage()?.removeItem(PUSH_OWNER_KEY);
};

/**
 * Before sign-out: drop this browser's push subscription on the API and in the browser, so the next user of this
 * browser gets nothing of ours. Best-effort: never throws, never blocks sign-out for long.
 */
export const releasePushDevice = async (token: string | undefined): Promise<void> => {
  try {
    if (!pushSupported()) return;
    const sub = await currentSubscription();
    if (!sub) return;
    if (token) await deleteDevice(sub.endpoint, token).catch(() => {});
    await sub.unsubscribe().catch(() => {});
    setPushOwner(null);
  } catch {
    // best-effort
  }
};
