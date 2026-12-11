"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { usePostSourceSubscription } from "../model/use-subscription";

type SubscribeLinkProps = {
  post: Parameters<typeof usePostSourceSubscription>[0];
};

/** «Подписаться» as a text button (post modal and post page headers). Nothing for our own posts. */
export const SubscribeLink = ({ post }: SubscribeLinkProps) => {
  const tFeed = useTranslations("feed");
  const t = useTranslations("comments");
  const { canSubscribe, subscribed, toggle } = usePostSourceSubscription(post);
  if (!canSubscribe) return null;

  return (
    <button
      type="button"
      onClick={toggle}
      className={cn(
        "shrink-0 cursor-pointer text-13 font-semibold transition-opacity hover:opacity-80",
        subscribed ? "text-muted-foreground" : "text-brand",
      )}
    >
      {subscribed ? t("subscribed") : tFeed("subscribe")}
    </button>
  );
};
