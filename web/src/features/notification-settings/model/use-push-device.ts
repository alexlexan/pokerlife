"use client";

import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { MyNotifications, NotificationLocale, PushDevices } from "@/types/api";
import { sameKey, urlBase64ToUint8Array } from "../lib/push-key";
import { NOTIFICATIONS_KEY } from "./keys";

/**
 * This browser's push state: checking (before mount), unsupported (no service worker / Push API, e.g. iOS outside
 * a home-screen app), unavailable (the server has no VAPID key), denied (the user blocked notifications), on / off.
 */
export type PushDeviceState = "checking" | "unsupported" | "unavailable" | "denied" | "on" | "off";

const SW_URL = "/sw.js";

const supported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const currentSubscription = async (): Promise<PushSubscription | null> => {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
};

/**
 * The «В браузере» tile: subscribes / unsubscribes THIS device (service worker /sw.js + PushManager) and tells the API
 * (POST / DELETE /me/push-subscriptions). An existing subscription is re-sent on mount: it moves to the signed-in user.
 */
export const usePushDevice = (vapidKey: string | null | undefined, locale: NotificationLocale) => {
  const token = useAccessToken();
  const qc = useQueryClient();
  const [support, setSupport] = useState<boolean | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);

  const setDevices = useCallback(
    ({ devices }: PushDevices) =>
      qc.setQueryData<MyNotifications>(NOTIFICATIONS_KEY, (old) =>
        old ? { ...old, channels: { ...old.channels, push: { ...old.channels.push, devices } } } : old,
      ),
    [qc],
  );

  const send = useCallback(
    async (sub: PushSubscription) => {
      const { endpoint, keys } = sub.toJSON();
      const body = { endpoint, keys: { p256dh: keys?.p256dh, auth: keys?.auth }, locale };
      setDevices(await apiFetchWithError<PushDevices>("/me/push-subscriptions", token, { method: "POST", body: JSON.stringify(body) }));
    },
    [token, locale, setDevices],
  );

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      if (!supported()) return setSupport(false);
      const sub = await currentSubscription().catch(() => null);
      if (cancelled) return;
      setSupport(true);
      setPermission(Notification.permission);
      setSubscribed(!!sub);
      if (sub && token && vapidKey) send(sub).catch(() => {});
    };
    void check();
    return () => {
      cancelled = true;
    };
  }, [token, vapidKey, send]);

  /** Ask permission, subscribe, register with the API. Resolves false when the user did not allow notifications. */
  const enable = useCallback(async (): Promise<boolean> => {
    if (!vapidKey || !supported()) return false;
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== "granted") return false;
      await navigator.serviceWorker.register(SW_URL, { scope: "/" });
      const reg = await navigator.serviceWorker.ready;
      const key = urlBase64ToUint8Array(vapidKey);
      let sub = await reg.pushManager.getSubscription();
      if (sub && !sameKey(sub.options.applicationServerKey, key)) {
        await sub.unsubscribe();
        sub = null;
      }
      sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      try {
        await send(sub);
      } catch (e) {
        await sub.unsubscribe().catch(() => {});
        throw e;
      }
      setSubscribed(true);
      return true;
    } finally {
      setBusy(false);
    }
  }, [vapidKey, send]);

  /** Unsubscribe this device and drop it on the API. */
  const disable = useCallback(async () => {
    setBusy(true);
    try {
      const sub = await currentSubscription();
      setSubscribed(false);
      if (!sub) return;
      const { endpoint } = sub;
      await sub.unsubscribe();
      setDevices(
        await apiFetchWithError<PushDevices>("/me/push-subscriptions", token, { method: "DELETE", body: JSON.stringify({ endpoint }) }),
      );
    } finally {
      setBusy(false);
    }
  }, [token, setDevices]);

  const state: PushDeviceState =
    support === null ? "checking"
    : !support ? "unsupported"
    : !vapidKey ? "unavailable"
    : permission === "denied" ? "denied"
    : subscribed ? "on"
    : "off";

  return { state, busy, enable, disable };
};
