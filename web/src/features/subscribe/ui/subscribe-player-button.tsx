"use client";

import type { MouseEvent } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { pill } from "@/components/ui/pill";
import { useSubscription } from "../model/use-subscription";

type SubscribePlayerButtonProps = {
  playerId: string;
  variant?: "outline" | "solid";
  className?: string;
};

/** «Подписаться / Вы подписаны» pill for a player (profile, player tiles). */
export const SubscribePlayerButton = ({ playerId, variant = "outline", className }: SubscribePlayerButtonProps) => {
  const t = useTranslations("players");
  const { subscribed, toggle } = useSubscription({ playerId });

  const onClick = (e: MouseEvent) => {
    e.preventDefault(); // inside a link card: don't follow it
    toggle(e);
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        pill({
          tone: subscribed ? "active" : variant === "solid" ? "solid" : "ghost",
          size: variant === "solid" ? "md" : "sm",
        }),
        className,
      )}
    >
      {subscribed ? t("subscribed") : t("subscribe")}
    </button>
  );
};
