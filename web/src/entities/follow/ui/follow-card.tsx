// web/src/entities/follow/ui/follow-card.tsx
"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { FollowItem } from "@/types/api";
import { Avatar } from "@/components/ui/avatar";
import { Link } from "@/i18n/navigation";
import { TIME_ZONE } from "@/i18n/routing";
import { localName } from "@/lib/derive";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useNow } from "@/shared/lib";
import { followEyebrow, followMeta } from "../lib/follow-text";

type FaceLinkProps = { href: string | null; className: string; children: ReactNode };

/** Our pages through the locale-aware Link; a media's t.me / x.com in a new tab; nothing to open → a plain block. */
const FaceLink = ({ href, className, children }: FaceLinkProps) => {
  if (!href) return <div className={className}>{children}</div>;
  if (/^https?:\/\//.test(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
};

type FollowCardProps = {
  item: FollowItem;
  /** Bottom row: «Подписан» + bell, or a full-width «Подписаться» for a suggestion. */
  actions: ReactNode;
  className?: string;
};

/** A «Подписки» tile: avatar (amber ring + LIVE when live), kind line, name, meta line, actions. */
export const FollowCard = ({ item, actions, className }: FollowCardProps) => {
  const t = useTranslations("me.subscriptions");
  const locale = useLocale();
  const now = useNow();
  const name = localName(item, locale);
  const eyebrow = followEyebrow(item);
  const joined = followMeta(item, { now, timeZone: TIME_ZONE, locale })
    .map((m) => t(m.key, m.values))
    .join(" · ");
  const meta = joined.charAt(0).toUpperCase() + joined.slice(1);

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col items-center rounded-tile border border-ink/9 bg-surface px-3 pb-4 pt-5 text-center shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]",
        className,
      )}
    >
      <FaceLink href={item.href} className={cn("flex w-full min-w-0 flex-col items-center rounded-2xl", FOCUS_RING)}>
        <span className="relative">
          <Avatar
            src={item.avatarUrl}
            name={name}
            sizes="72px"
            className={cn("size-[72px] text-lg", item.live && "ring-[3px] ring-live ring-offset-2 ring-offset-surface")}
          />
          {item.live && (
            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-live px-1.5 py-0.5 text-2xs font-bold uppercase tracking-[0.1em] text-live-foreground">
              {t("liveBadge")}
            </span>
          )}
        </span>
        <span className="mt-3.5 w-full truncate text-2xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          {t(eyebrow.key, eyebrow.values)}
        </span>
        <span className="mt-1 w-full truncate text-15 font-bold">{name}</span>
        <span className="mt-1 h-4 w-full truncate text-xs text-muted-foreground">{meta}</span>
      </FaceLink>
      <div className="mt-4 flex w-full items-center justify-center gap-2">{actions}</div>
    </div>
  );
};
