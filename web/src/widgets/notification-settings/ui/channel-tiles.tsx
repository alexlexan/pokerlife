"use client";

import { useState } from "react";
import { Bell, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { TelegramIcon } from "@/features/link-accounts";
import {
  usePatchNotifications,
  usePushDevice,
  type PushDeviceState,
} from "@/features/notification-settings";
import type { MyNotifications, NotificationLocale, NotificationsConfig } from "@/types/api";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { ChannelTile } from "./channel-tile";

type ChannelTilesProps = {
  data: MyNotifications;
  config: NotificationsConfig | undefined;
  locale: NotificationLocale;
};

const PUSH_HINT: Partial<Record<PushDeviceState, string>> = {
  unsupported: "hints.pushUnsupported",
  unavailable: "hints.pushUnavailable",
  denied: "hints.pushDenied",
};

/** The three channel tiles: this browser's push, the Telegram bot, the e-mail digest (not yet). */
export const ChannelTiles = ({ data, config, locale }: ChannelTilesProps) => {
  const t = useTranslations("me.notifications");
  const patch = usePatchNotifications();
  const push = usePushDevice(config?.vapidPublicKey, locale);
  // the browser tile's value while the permission prompt / subscribe runs
  const [pending, setPending] = useState<boolean | null>(null);
  const [pushFailed, setPushFailed] = useState(false);
  const { settings, channels } = data;

  const pushOn = push.state === "on" && settings.push;
  const pushUsable = push.state === "on" || push.state === "off";
  const togglePush = async (next: boolean) => {
    setPending(next);
    setPushFailed(false);
    try {
      if (next) {
        const ok = await push.enable();
        if (ok && !settings.push) patch.mutate({ push: true });
      } else await push.disable();
    } catch {
      setPushFailed(true);
    } finally {
      setPending(null);
    }
  };
  const pushHint = pushFailed ? t("hints.pushError") : PUSH_HINT[push.state] ? t(PUSH_HINT[push.state]!) : null;

  const tg = channels.telegram;
  const tgAvailable = tg.available && (config?.telegram ?? true);
  const tgHint = !tgAvailable
    ? t("hints.telegramUnavailable")
    : !tg.linked
      ? (
          <a href="#accounts" className={cn("underline underline-offset-2 hover:no-underline", FOCUS_RING)}>
            {t("hints.telegramUnlinked")}
          </a>
        )
      : tg.blocked && !settings.telegram
        ? t("hints.telegramBlocked")
        : null;
  const bot = config?.telegramBot;

  return (
    <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
      <ChannelTile
        icon={<Bell />}
        title={t("channels.browser")}
        subtitle={t("channels.browserSub")}
        checked={pending ?? pushOn}
        disabled={!pushUsable || push.busy}
        onChange={(next) => void togglePush(next)}
        hint={pushHint}
      />
      <ChannelTile
        icon={<TelegramIcon />}
        title={t("channels.telegram")}
        subtitle={bot ? t("channels.telegramBot", { bot }) : t("channels.telegramBotDefault")}
        checked={tgAvailable && tg.linked && settings.telegram}
        disabled={!tgAvailable || !tg.linked}
        onChange={(next) => patch.mutate({ telegram: next })}
        hint={tgHint}
      />
      <ChannelTile
        icon={<Mail />}
        title={t("channels.email")}
        subtitle={t("channels.emailSub")}
        checked={false}
        disabled
        onChange={() => {}}
        chip={t("channels.soon")}
      />
    </div>
  );
};
