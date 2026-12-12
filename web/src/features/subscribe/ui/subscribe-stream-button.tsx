"use client";

import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { cn } from "@/lib/utils";
import { useAccessToken } from "@/shared/api";
import { useSubscriptions } from "../model/use-subscriptions";
import { useSubscription } from "../model/use-subscription";

type SubscribeStreamButtonProps = { streamId: string; className?: string };

/** «Подписаться / Вы подписаны» for a channel without a player (stream page); a player's channel is followed via the player. */
export const SubscribeStreamButton = ({ streamId, className }: SubscribeStreamButtonProps) => {
  const t = useTranslations("players");
  const token = useAccessToken();
  const { data: subscriptions } = useSubscriptions();
  const { subscribed, toggle } = useSubscription({ streamId });
  return (
    <button
      type="button"
      onClick={toggle}
      // signed in: wait for the list (a click before it loads can't tell subscribe from unsubscribe); a guest goes to sign-in
      disabled={!!token && !subscriptions}
      className={cn(pill({ tone: subscribed ? "active" : "solid", size: "sm" }), className)}
    >
      {subscribed ? t("subscribed") : t("subscribe")}
    </button>
  );
};
