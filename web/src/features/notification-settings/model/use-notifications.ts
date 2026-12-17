"use client";

import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { MY_FOLLOWS_KEY } from "@/entities/follow";
import { ApiError, apiFetch, apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { track } from "@/shared/lib/analytics";
import type {
  MyNotifications,
  NotificationLocale,
  NotificationSettingsPatch,
  NotificationTest,
  NotificationsConfig,
  SubscriptionNotify,
} from "@/types/api";
import { localeOnly, syncBody } from "../lib/locale-sync";
import { NOTIFICATIONS_CONFIG_KEY, NOTIFICATIONS_KEY, PATCH_NOTIFICATIONS_KEY } from "./keys";

/** Which channels the server has (public, rarely changes). */
export const useNotificationsConfig = () =>
  useQuery({
    queryKey: NOTIFICATIONS_CONFIG_KEY,
    queryFn: () => apiFetch<NotificationsConfig>("/notifications/config", { cache: "no-store" }),
    staleTime: 10 * 60_000,
  });

/** My settings, channels and followed targets with their bells (GET /me/notifications); disabled for a guest. */
export const useMyNotifications = () => {
  const token = useAccessToken();
  return useQuery({
    queryKey: NOTIFICATIONS_KEY,
    queryFn: () => apiFetchWithError<MyNotifications>("/me/notifications", token, { cache: "no-store" }),
    enabled: !!token,
  });
};

const patchRequest = (token: string | undefined, body: NotificationSettingsPatch) =>
  apiFetchWithError<MyNotifications>("/me/notifications", token, { method: "PATCH", body: JSON.stringify(body) });

/** Only the last of concurrent patches writes the cache (an earlier response would undo a later optimistic flip). */
const lastPatch = (qc: QueryClient) => qc.isMutating({ mutationKey: PATCH_NOTIFICATIONS_KEY }) === 1;

const settle = (qc: QueryClient, dto: MyNotifications | undefined) => {
  if (!lastPatch(qc)) return;
  if (dto) qc.setQueryData(NOTIFICATIONS_KEY, dto);
  else void qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
};

/** PATCH /me/notifications: the switch flips at once, a failure rolls it back. */
export const usePatchNotifications = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationKey: PATCH_NOTIFICATIONS_KEY,
    mutationFn: (body: NotificationSettingsPatch) => patchRequest(token, body),
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: NOTIFICATIONS_KEY });
      const previous = qc.getQueryData<MyNotifications>(NOTIFICATIONS_KEY);
      qc.setQueryData<MyNotifications>(NOTIFICATIONS_KEY, (old) =>
        old ? { ...old, settings: { ...old.settings, ...body } } : old,
      );
      return { previous };
    },
    onError: (_err, _body, context) => {
      if (lastPatch(qc)) qc.setQueryData(NOTIFICATIONS_KEY, context?.previous);
    },
    onSuccess: () => track("notification_settings", {}),
    onSettled: (dto) => settle(qc, dto),
  });
};

type BellVars = { id: string; notify: boolean };

/** Flip one subscription's bell in both lists (a followed player sits in «Стримы» and «Новости»: one subscription). */
const setBell = (qc: QueryClient, id: string, notify: boolean) => {
  const flip = (items: MyNotifications["streams"]) => items.map((i) => (i.id === id ? { ...i, notify } : i));
  qc.setQueryData<MyNotifications>(NOTIFICATIONS_KEY, (old) =>
    old ? { ...old, streams: flip(old.streams), news: flip(old.news) } : old,
  );
};

/** One subscription's bell in the «Стримы» / «Новости» lists (PATCH /subscriptions/:id), optimistic. */
export const useToggleBell = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notify }: BellVars) =>
      apiFetchWithError<SubscriptionNotify>(`/subscriptions/${id}`, token, { method: "PATCH", body: JSON.stringify({ notify }) }),
    onMutate: async ({ id, notify }) => {
      await qc.cancelQueries({ queryKey: NOTIFICATIONS_KEY });
      setBell(qc, id, notify);
    },
    onError: (_err, { id, notify }) => setBell(qc, id, !notify),
    onSuccess: (_r, { notify }) => track("toggle_notify", { on: notify }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
      void qc.invalidateQueries({ queryKey: MY_FOLLOWS_KEY });
    },
  });
};

/** POST /me/notifications/test → per-channel result (429 too_many when sent again within a minute). */
export const useSendTest = () => {
  const token = useAccessToken();
  return useMutation({
    mutationFn: () => apiFetchWithError<NotificationTest>("/me/notifications/test", token, { method: "POST" }),
  });
};

/** The browser's IANA zone (quiet hours are kept in it). */
const browserTimeZone = (): string | null => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
};

/**
 * Once per mount: store this browser's time zone and the site language when they differ from the saved ones.
 * Same mutation key as the switches, so it never overwrites a switch flipped meanwhile. A zone the API rejects (400)
 * is dropped and the locale is sent alone.
 */
export const useSyncNotificationLocale = (data: MyNotifications | undefined, locale: NotificationLocale) => {
  const token = useAccessToken();
  const qc = useQueryClient();
  const done = useRef(false);
  const sync = useMutation({
    mutationKey: PATCH_NOTIFICATIONS_KEY,
    mutationFn: async (body: NotificationSettingsPatch) => {
      try {
        return await patchRequest(token, body);
      } catch (e) {
        const retry = e instanceof ApiError && e.status === 400 ? localeOnly(body) : null;
        if (!retry) throw e;
        return patchRequest(token, retry);
      }
    },
    onSettled: (dto) => settle(qc, dto),
  });
  const { mutate } = sync;

  useEffect(() => {
    if (!data || !token || done.current) return;
    done.current = true;
    const body = syncBody(data.settings, browserTimeZone(), locale);
    if (body) mutate(body);
  }, [data, token, locale, mutate]);
};
