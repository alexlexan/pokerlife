"use client";

import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type {
  MyNotifications,
  NotificationLocale,
  NotificationSettingsPatch,
  NotificationTest,
  NotificationsConfig,
  SubscriptionNotify,
} from "@/types/api";
import { MY_FOLLOWS_KEY, NOTIFICATIONS_CONFIG_KEY, NOTIFICATIONS_KEY } from "./keys";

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

/** PATCH /me/notifications: the switch flips at once, a failure rolls it back. */
export const usePatchNotifications = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: NotificationSettingsPatch) => patchRequest(token, body),
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: NOTIFICATIONS_KEY });
      const previous = qc.getQueryData<MyNotifications>(NOTIFICATIONS_KEY);
      qc.setQueryData<MyNotifications>(NOTIFICATIONS_KEY, (old) =>
        old ? { ...old, settings: { ...old.settings, ...body } } : old,
      );
      return { previous };
    },
    onError: (_err, _body, context) => qc.setQueryData(NOTIFICATIONS_KEY, context?.previous),
    onSuccess: (dto) => qc.setQueryData(NOTIFICATIONS_KEY, dto),
  });
};

type BellVars = { id: string; notify: boolean };

/** One subscription's bell in the «Стримы» / «Новости» lists (PATCH /subscriptions/:id), optimistic. */
export const useToggleBell = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notify }: BellVars) =>
      apiFetchWithError<SubscriptionNotify>(`/subscriptions/${id}`, token, { method: "PATCH", body: JSON.stringify({ notify }) }),
    onMutate: async ({ id, notify }) => {
      await qc.cancelQueries({ queryKey: NOTIFICATIONS_KEY });
      const previous = qc.getQueryData<MyNotifications>(NOTIFICATIONS_KEY);
      // a followed player sits in both lists: one subscription, one bell
      const flip = (items: MyNotifications["streams"]) => items.map((i) => (i.id === id ? { ...i, notify } : i));
      qc.setQueryData<MyNotifications>(NOTIFICATIONS_KEY, (old) =>
        old ? { ...old, streams: flip(old.streams), news: flip(old.news) } : old,
      );
      return { previous };
    },
    onError: (_err, _vars, context) => qc.setQueryData(NOTIFICATIONS_KEY, context?.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: MY_FOLLOWS_KEY }),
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

/** Once per mount: store this browser's time zone and the site language when they differ from the saved ones. */
export const useSyncNotificationLocale = (data: MyNotifications | undefined, locale: NotificationLocale) => {
  const token = useAccessToken();
  const qc = useQueryClient();
  const done = useRef(false);
  useEffect(() => {
    if (!data || !token || done.current) return;
    done.current = true;
    const tz = browserTimeZone();
    const body: NotificationSettingsPatch = {
      ...(tz && tz !== data.settings.timezone && { timezone: tz }),
      ...(locale !== data.settings.locale && { locale }),
    };
    if (!Object.keys(body).length) return;
    patchRequest(token, body)
      .then((dto) => qc.setQueryData(NOTIFICATIONS_KEY, dto))
      .catch(() => {}); // an unknown zone on the server: quiet hours stay in the saved one
  }, [data, token, locale, qc]);
};
