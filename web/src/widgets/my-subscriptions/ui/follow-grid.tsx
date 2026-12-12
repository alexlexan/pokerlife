// web/src/widgets/my-subscriptions/ui/follow-grid.tsx
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { FollowItem } from "@/types/api";
import { FollowCard, FollowCardSkeleton } from "@/entities/follow";
import { FollowButton, NotifyBell, followTarget } from "@/features/subscribe";
import { cn } from "@/lib/utils";
import { FIRST_DESKTOP, FIRST_MOBILE, hiddenMore } from "../lib/filter";

/** 2 columns on a phone, 3 on a tablet, 5 from lg (Doop). */
export const FOLLOW_GRID = "grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-5";

/** Cards past the first 6 (below lg) / 10 (lg) stay hidden until «Показать ещё» — CSS, so SSR and hydration agree. */
const collapsed = (i: number) => (i >= FIRST_DESKTOP ? "hidden" : i >= FIRST_MOBILE ? "hidden lg:flex" : undefined);

const MORE = "cursor-pointer self-center text-sm font-semibold text-brand transition-opacity hover:opacity-80";

type FollowGridProps = { items: FollowItem[] };

export const FollowGrid = ({ items }: FollowGridProps) => {
  const t = useTranslations("me.subscriptions");
  const [expanded, setExpanded] = useState(false);
  const more = hiddenMore(items.length);
  return (
    <>
      <div className={FOLLOW_GRID}>
        {items.map((item, i) => (
          <FollowCard
            key={`${item.kind}:${item.targetId}`}
            item={item}
            className={expanded ? undefined : collapsed(i)}
            actions={
              <>
                <FollowButton target={followTarget(item)} assumeSubscribed className="flex-1" />
                {item.id && <NotifyBell subscriptionId={item.id} notify={item.notify} />}
              </>
            }
          />
        ))}
      </div>
      {!expanded && more.mobile > 0 && (
        <button type="button" className={cn(MORE, "lg:hidden")} onClick={() => setExpanded(true)}>
          {t("showMore", { count: more.mobile })}
        </button>
      )}
      {!expanded && more.desktop > 0 && (
        <button type="button" className={cn(MORE, "hidden lg:block")} onClick={() => setExpanded(true)}>
          {t("showMore", { count: more.desktop })}
        </button>
      )}
    </>
  );
};

/** While the tab loads: as many grey cards as the grid would show. */
export const FollowGridSkeleton = () => (
  <div className={FOLLOW_GRID}>
    {Array.from({ length: FIRST_DESKTOP }, (_, i) => (
      <FollowCardSkeleton key={i} className={collapsed(i)} />
    ))}
  </div>
);
