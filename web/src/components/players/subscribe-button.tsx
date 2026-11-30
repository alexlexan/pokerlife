"use client";

import { useSession, signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useSubscriptions, useToggleSubscription } from "@/hooks/use-subscription";
import { cn } from "@/lib/utils";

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
    if (sub) unsubscribe.mutate(sub.id);
    else subscribe.mutate({ playerId });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-semibold transition-colors",
        sub
          ? "bg-brand/15 text-brand"
          : variant === "solid"
            ? "bg-brand text-brand-foreground hover:opacity-90"
            : "border border-ink/14 hover:border-ink/30",
        variant === "solid" ? "h-11 px-5 text-sm" : "h-8 px-3 text-xs",
        className,
      )}
    >
      {sub ? t("subscribed") : t("subscribe")}
    </button>
  );
}
