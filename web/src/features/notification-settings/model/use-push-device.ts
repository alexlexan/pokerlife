"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";
import { useAccessToken } from "@/shared/api";
import type { MyNotifications, NotificationLocale, PushDevices } from "@/types/api";
import { mountAction, withTimeout } from "../lib/push-mount";
import { sameKey, urlBase64ToUint8Array } from "../lib/push-key";
import { NOTIFICATIONS_KEY } from "./keys";
import { currentSubscription, deleteDevice, postDevice, pushOwner, pushSupported, setPushOwner } from "./push-browser";

/**
 * This browser's push state: checking (before mount), unsupported (no service worker / Push API, e.g. iOS outside
 * a home-screen app), unavailable (the server has no VAPID key), denied (the user blocked notifications), on / off.
 */
export type PushDeviceState = "checking" | "unsupported" | "unavailable" | "denied" | "on" | "off";

const SW_URL = "/sw.js";
/** A service worker that never activates must not leave the tile spinning. */
const READY_TIMEOUT_MS = 10_000;

/**
 * The «В браузере» tile: subscribes / unsubscribes THIS device and tells the API (POST / DELETE /me/push-subscriptions).
 * On mount a subscription this user made here is re-sent once (keeps the API in step) or renewed after a VAPID key
 * change; one made by another user of this browser (pl-push-owner) shows as off and is left alone.
 */
export const usePushDevice = (vapidKey: string | null | undefined, locale: NotificationLocale) => {
  const token = useAccessToken();
  const userId = useSession().data?.user?.id ?? null;
  const qc = useQueryClient();
  const [support, setSupport] = useState<boolean | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  // token and locale change on session refresh / focus: read them through refs so the mount check doesn't re-run
  const tokenRef = useRef(token);
  const localeRef = useRef(locale);
  const posted = useRef(new Set<string>());
  useEffect(() => {
    tokenRef.current = token;
    localeRef.current = locale;
  }, [token, locale]);

  const setDevices = useCallback(
    ({ devices }: PushDevices) =>
      qc.setQueryData<MyNotifications>(NOTIFICATIONS_KEY, (old) =>
        old ? { ...old, channels: { ...old.channels, push: { ...old.channels.push, devices } } } : old,
      ),
    [qc],
  );

  const send = useCallback(
    async (sub: PushSubscription) => {
      setDevices(await postDevice(sub, tokenRef.current, localeRef.current));
      if (userId) posted.current.add(`${sub.endpoint}|${userId}`);
    },
    [setDevices, userId],
  );

  const subscribe = useCallback(async (reg: ServiceWorkerRegistration, key: Uint8Array<ArrayBuffer>) => {
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    try {
      await send(sub);
    } catch (e) {
      await sub.unsubscribe().catch(() => {});
      throw e;
    }
    setPushOwner(userId);
    return sub;
  }, [send, userId]);

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      if (!pushSupported()) return setSupport(false);
      const sub = await currentSubscription().catch(() => null);
      if (cancelled) return;
      setSupport(true);
      setPermission(Notification.permission);
      if (!vapidKey) return setSubscribed(!!sub);
      const key = urlBase64ToUint8Array(vapidKey);
      const action = mountAction({
        hasSub: !!sub,
        owner: pushOwner(),
        userId,
        keyMatches: !!sub && sameKey(sub.options.applicationServerKey, key),
        permission: Notification.permission,
      });
      setSubscribed(action === "repost" || action === "resubscribe");
      if (!sub || action === "off" || action === "wait" || action === "foreign") return;
      if (action === "repost") {
        if (tokenRef.current && !posted.current.has(`${sub.endpoint}|${userId}`)) await send(sub).catch(() => {});
        return;
      }
      await sub.unsubscribe().catch(() => {});
      if (action === "drop") return;
      const reg = await navigator.serviceWorker.getRegistration("/");
      const ok = reg && tokenRef.current ? await subscribe(reg, key).then(() => true, () => false) : false;
      if (!cancelled) setSubscribed(ok);
    };
    void check();
    return () => {
      cancelled = true;
    };
  }, [vapidKey, userId, send, subscribe]);

  /** Ask permission, subscribe, register with the API. Resolves false when the user did not allow notifications. */
  const enable = useCallback(async (): Promise<boolean> => {
    if (!vapidKey || !pushSupported()) return false;
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== "granted") return false;
      await navigator.serviceWorker.register(SW_URL, { scope: "/" });
      const reg = await withTimeout(navigator.serviceWorker.ready, READY_TIMEOUT_MS);
      const key = urlBase64ToUint8Array(vapidKey);
      const old = await reg.pushManager.getSubscription();
      if (old && sameKey(old.options.applicationServerKey, key)) {
        await send(old);
        setPushOwner(userId);
      } else {
        await old?.unsubscribe();
        await subscribe(reg, key);
      }
      setSubscribed(true);
      return true;
    } finally {
      setBusy(false);
    }
  }, [vapidKey, send, subscribe, userId]);

  /** Unsubscribe this device and drop it on the API. */
  const disable = useCallback(async () => {
    setBusy(true);
    try {
      const sub = await currentSubscription();
      setSubscribed(false);
      setPushOwner(null);
      if (!sub) return;
      const { endpoint } = sub;
      await sub.unsubscribe();
      setDevices(await deleteDevice(endpoint, tokenRef.current));
    } finally {
      setBusy(false);
    }
  }, [setDevices]);

  const state: PushDeviceState =
    support === null ? "checking"
    : !support ? "unsupported"
    : !vapidKey ? "unavailable"
    : permission === "denied" ? "denied"
    : subscribed ? "on"
    : "off";

  return { state, busy, enable, disable };
};
