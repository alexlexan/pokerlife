"use client";

import { useLocale, useTranslations } from "next-intl";
import { Tile } from "@/components/ui/tile";
import {
  useMyNotifications,
  useNotificationsConfig,
  usePatchNotifications,
  useSyncNotificationLocale,
} from "@/features/notification-settings";
import type { NotificationLocale } from "@/types/api";
import { ChannelTiles } from "./channel-tiles";
import { FollowColumn } from "./follow-column";
import { QuietHours } from "./quiet-hours";
import { Switch } from "./switch";
import { TestSend } from "./test-send";

/** «Уведомления» on /me (right column): channels, quiet hours, «Стримы» / «Новости» with bells, big results. */
export const NotificationsCard = () => {
  const t = useTranslations("me.notifications");
  const locale: NotificationLocale = useLocale() === "en" ? "en" : "ru";
  const { data, isError } = useMyNotifications();
  const { data: config } = useNotificationsConfig();
  const patch = usePatchNotifications();
  useSyncNotificationLocale(data, locale);

  return (
    <Tile className="p-5 md:p-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-2xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{t("eyebrow")}</p>
          <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight">{t("title")}</h2>
        </div>
        {data && <QuietHours from={data.settings.quietFrom} to={data.settings.quietTo} />}
      </div>
      {isError && <p className="mt-4 text-sm text-muted-foreground">{t("loadError")}</p>}
      {!data && !isError && <div className="mt-5 h-64 animate-pulse rounded-2xl bg-surface-2" aria-hidden />}
      {data && (
        <>
          <ChannelTiles data={data} config={config} locale={locale} />
          <div className="my-6 h-px bg-line" />
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            <FollowColumn
              list="streams"
              items={data.streams}
              enabled={data.settings.streams}
              onEnabledChange={(streams) => patch.mutate({ streams })}
            />
            <FollowColumn
              list="news"
              items={data.news}
              enabled={data.settings.news}
              onEnabledChange={(news) => patch.mutate({ news })}
            />
          </div>
          <div className="my-6 h-px bg-line" />
          <div className="flex items-start gap-3.5">
            <Switch
              checked={data.settings.bigResults}
              onChange={(bigResults) => patch.mutate({ bigResults })}
              label={t("bigResults.title")}
              className="mt-0.5"
            />
            <div className="min-w-0">
              <p className="text-15 font-semibold leading-tight">{t("bigResults.title")}</p>
              <p className="mt-1 text-13 text-muted-foreground">{t("bigResults.subtitle")}</p>
            </div>
          </div>
          <div className="mt-6">
            <TestSend />
          </div>
        </>
      )}
    </Tile>
  );
};
