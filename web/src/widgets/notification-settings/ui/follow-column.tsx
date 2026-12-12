"use client";

import { useLocale, useTranslations } from "next-intl";
import { useToggleBell } from "@/features/notification-settings";
import { Avatar } from "@/components/ui/avatar";
import { Link } from "@/i18n/navigation";
import { TIME_ZONE } from "@/i18n/routing";
import { localName } from "@/lib/derive";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useNow } from "@/shared/lib";
import type { FollowItem } from "@/types/api";
import { rowMeta, type NotifyList } from "../lib/notify-text";
import { Switch } from "./switch";

/** Rows shown per column; the rest are on the «Подписки» tab. */
const ROWS = 4;

type FollowColumnProps = {
  list: NotifyList;
  items: FollowItem[];
  /** The block switch (settings.streams / settings.news). */
  enabled: boolean;
  onEnabledChange: (next: boolean) => void;
};

/** «Стримы» or «Новости»: the block switch, up to 4 followed targets with their bells, «Все … · N». */
export const FollowColumn = ({ list, items, enabled, onEnabledChange }: FollowColumnProps) => {
  const t = useTranslations("me.notifications");
  const locale = useLocale();
  const now = useNow();
  const bell = useToggleBell();
  const title = t(`${list}.title`);

  return (
    <section className="flex min-w-0 flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-bold tracking-tight">{title}</h3>
          <p className="mt-0.5 text-13 text-muted-foreground">{t(`${list}.subtitle`)}</p>
        </div>
        <Switch checked={enabled} onChange={onEnabledChange} label={title} className="mt-1" />
      </div>
      {items.length === 0 ? (
        <p className="mt-4 text-13 text-muted-foreground">{t(`${list}.empty`)}</p>
      ) : (
        <ul className={cn("mt-4 flex flex-col gap-3.5", !enabled && "opacity-50")}>
          {items.slice(0, ROWS).map((item) => {
            const name = localName(item, locale);
            const meta = rowMeta(item, list, { now, timeZone: TIME_ZONE })
              .map((m) => t(m.key, m.values))
              .join(" · ");
            return (
              <li key={`${list}:${item.id}`} className="flex items-center gap-3">
                <Avatar
                  src={item.avatarUrl}
                  name={name}
                  sizes="36px"
                  className={cn("size-9 shrink-0 text-xs", item.live && "ring-2 ring-live ring-offset-2 ring-offset-surface")}
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold">{name}</span>
                  <span className="truncate text-xs text-muted-foreground">{meta}</span>
                </span>
                {item.id && (
                  <Switch
                    checked={item.notify}
                    onChange={(notify) => bell.mutate({ id: item.id!, notify })}
                    label={name}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
      {items.length > 0 && (
        <Link href="/me/subscriptions" className={cn("mt-4 self-start text-13 font-semibold text-brand-text hover:underline", FOCUS_RING)}>
          {t(`${list}.all`, { count: items.length })}
        </Link>
      )}
    </section>
  );
};
