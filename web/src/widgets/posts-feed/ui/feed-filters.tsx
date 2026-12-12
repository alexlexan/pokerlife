"use client";

import { useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { goToSignIn } from "@/shared/api";
import { Chip } from "@/components/ui/chip";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { ViewToggle } from "@/components/ui/view-toggle";
import type { FeedView } from "@/features/feed-view";
import { useSubscriptions } from "@/features/subscribe";
import type { FeedFilter } from "../model/use-feed";

const CATEGORIES = ["EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS"] as const;

type FeedFiltersProps = {
  filter: FeedFilter;
  onFilter: (filter: FeedFilter) => void;
  view: FeedView | null;
  onView: (view: FeedView) => void;
};

/** Title, «Главное / Подписки» (a guest signs in first), grid ⇄ carousel toggle and category chips. */
export const FeedFilters = ({ filter, onFilter, view, onView }: FeedFiltersProps) => {
  const t = useTranslations("feed");
  const { data: session } = useSession();
  const { data: subscriptions } = useSubscriptions();
  const { category, favorites } = filter;

  const onTab = (tab: string) => {
    if (tab === "following" && !session) {
      goToSignIn();
      return;
    }
    onFilter({ category, favorites: tab === "following" });
  };

  return (
    <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-center gap-3 md:gap-4">
        <h2 className="hidden text-[26px] md:block">{t("title")}</h2>
        <SegmentedTabs
          value={favorites ? "following" : "main"}
          onChange={onTab}
          items={[
            { value: "main", label: t("main") },
            { value: "following", label: t("following"), count: subscriptions?.length || undefined },
          ]}
        />
        <span className="ml-auto md:order-first md:ml-0 lg:order-none">
          <ViewToggle value={view} onChange={onView} labels={{ grid: t("viewGrid"), carousel: t("viewCarousel") }} />
        </span>
      </div>
      <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0">
        <Chip active={!category} onClick={() => onFilter({ category: undefined, favorites })}>
          {t("all")}
        </Chip>
        {CATEGORIES.map((c) => (
          <Chip key={c} active={category === c} onClick={() => onFilter({ category: category === c ? undefined : c, favorites })}>
            {t(`categories.${c}`)}
          </Chip>
        ))}
      </div>
    </div>
  );
};
