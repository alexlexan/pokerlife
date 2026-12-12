"use client";

import { Bell, BellOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { cn } from "@/lib/utils";
import { useToggleNotify } from "../model/use-toggle-notify";

type NotifyBellProps = { subscriptionId: string; notify: boolean };

/** Round bell on a «Подписки» card: notifications about this subscription on/off (sent by part 5). */
export const NotifyBell = ({ subscriptionId, notify }: NotifyBellProps) => {
  const t = useTranslations("me.subscriptions");
  const toggle = useToggleNotify();
  const Icon = notify ? Bell : BellOff;
  const label = t("bell");
  return (
    <button
      type="button"
      onClick={() => toggle.mutate({ id: subscriptionId, notify: !notify })}
      disabled={toggle.isPending}
      aria-pressed={notify}
      aria-label={label}
      title={notify ? t("bellOff") : t("bellOn")}
      className={cn(pill({ tone: "ghost", size: "sm" }), "w-[34px] px-0", notify ? "text-foreground" : "text-muted-foreground")}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
};
