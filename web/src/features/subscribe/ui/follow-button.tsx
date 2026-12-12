"use client";

import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { cn } from "@/lib/utils";
import { useSubscription } from "../model/use-subscription";
import { useSubscriptions, type SubscriptionTarget } from "../model/use-subscriptions";

type FollowButtonProps = {
  target: SubscriptionTarget;
  /** A card from my subscriptions: reads «Подписан» until the subscriptions list has loaded. */
  assumeSubscribed?: boolean;
  className?: string;
};

/**
 * «Подписан» (ghost; a click unsubscribes) / «Подписаться» (solid) on a «Подписки» card. Disabled until the
 * subscriptions list is loaded: before that a click could not tell subscribe from unsubscribe.
 */
export const FollowButton = ({ target, assumeSubscribed = false, className }: FollowButtonProps) => {
  const t = useTranslations("me.subscriptions");
  const { data: subscriptions } = useSubscriptions();
  const { subscribed, toggle } = useSubscription(target);
  const on = subscriptions ? subscribed : assumeSubscribed;
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={!subscriptions}
      aria-pressed={on}
      title={on ? t("unfollow") : undefined}
      className={cn(pill({ tone: on ? "ghost" : "solid", size: "sm" }), "min-w-0", className)}
    >
      {on ? t("following") : t("follow")}
    </button>
  );
};
