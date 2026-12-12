// web/src/widgets/my-subscriptions/ui/suggestions.tsx
"use client";

import { useTranslations } from "next-intl";
import type { FollowItem } from "@/types/api";
import { FollowCard } from "@/entities/follow";
import { FollowButton, followTarget } from "@/features/subscribe";
import { Link } from "@/i18n/navigation";
import { FOLLOW_GRID } from "./follow-grid";

type SuggestionsProps = {
  items: FollowItem[];
  /** The user follows nobody yet: «Популярное на PokerLife» instead of «Похожи на тех…». */
  fresh: boolean;
};

/** «Вам может понравиться»: 5 cards from lg, 3 at md, 2 below. */
export const Suggestions = ({ items, fresh }: SuggestionsProps) => {
  const t = useTranslations("me.subscriptions");
  return (
    <section>
      <div className="mb-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold">{t("suggestTitle")}</h2>
          <p className="mt-1 truncate text-sm text-muted-foreground">{fresh ? t("suggestSubNew") : t("suggestSub")}</p>
        </div>
        <Link href="/players" className="shrink-0 text-sm font-semibold text-brand">
          {t("allPlayers")}
        </Link>
      </div>
      <div className={FOLLOW_GRID}>
        {items.map((item, i) => (
          <FollowCard
            key={`${item.kind}:${item.targetId}`}
            item={item}
            className={i >= 3 ? "hidden lg:flex" : i >= 2 ? "hidden md:flex" : undefined}
            actions={<FollowButton target={followTarget(item)} className="w-full" />}
          />
        ))}
      </div>
    </section>
  );
};
