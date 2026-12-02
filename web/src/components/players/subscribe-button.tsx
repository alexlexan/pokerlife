"use client";

import { useSession, signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useSubscriptions, useToggleSubscription } from "@/hooks/use-subscription";
import { isPendingSubscription } from "@/lib/engagement";
import { cn } from "@/lib/utils";
import { pill } from "@/components/ui/pill";

export function SubscribeButton({
  playerId,
  variant = "outline",
  className,
}: {
  playerId: string;
  variant?: "outline" | "solid";
  className?: string;
}) {
  const t = useTranslations("players");
  const { data: session } = useSession();
  const { data: subs } = useSubscriptions();
  const { subscribe, unsubscribe } = useToggleSubscription();
  const sub = subs?.find((s) => s.playerId === playerId);

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!session) {
      signIn("google");
      return;
    }
    if (sub && isPendingSubscription(sub)) return;
    if (sub) unsubscribe.mutate(sub.id);
    else subscribe.mutate({ playerId });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        pill({ tone: sub ? "active" : variant === "solid" ? "solid" : "ghost", size: variant === "solid" ? "md" : "sm" }),
        className,
      )}
    >
      {sub ? t("subscribed") : t("subscribe")}
    </button>
  );
}
