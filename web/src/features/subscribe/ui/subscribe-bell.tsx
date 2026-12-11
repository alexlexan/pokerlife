"use client";

import { BellOff, BellPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { usePostSourceSubscription } from "../model/use-subscription";

type SubscribeBellProps = {
  post: Parameters<typeof usePostSourceSubscription>[0];
  /** Icon size class, e.g. "size-4". */
  iconClassName?: string;
};

/** Bell icon in a card header: subscribe to the post's player / media source. Nothing for our own posts. */
export const SubscribeBell = ({ post, iconClassName = "size-4" }: SubscribeBellProps) => {
  const t = useTranslations("feed");
  const { canSubscribe, subscribed, toggle } = usePostSourceSubscription(post);
  if (!canSubscribe) return null;

  const Icon = subscribed ? BellOff : BellPlus;
  return (
    <button
      type="button"
      onClick={toggle}
      title={subscribed ? t("unsubscribe") : t("subscribe")}
      aria-label={t("subscribe")}
      aria-pressed={subscribed}
      className="cursor-pointer text-muted-foreground transition-colors hover:text-brand"
    >
      <Icon className={cn(iconClassName, subscribed && "text-brand")} />
    </button>
  );
};
