"use client";

import { useLocale, useTranslations } from "next-intl";
import { PageHeading } from "@/components/ui/page-heading";
import { Link } from "@/i18n/navigation";
import { SearchField } from "@/components/ui/search-field";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { PlayerTile } from "@/entities/player";
import { SubscribePlayerButton } from "@/features/subscribe";
import { FOCUS_RING, PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useSentinel } from "@/shared/lib";
import { usePlayersList } from "../model/use-players-list";

type TileSkeletonsProps = {
  count: number;
};

const TileSkeletons = ({ count }: TileSkeletonsProps) =>
  Array.from({ length: count }).map((_, i) => <div key={i} className="aspect-[3/4] animate-pulse rounded-tile bg-surface-2" />);

/** The players page: heading with the count and search, all / live tabs, a grid of tiles that loads as it scrolls. */
export const PlayersList = () => {
  const t = useTranslations("players");
  const locale = useLocale();
  const list = usePlayersList();
  const sentinelRef = useSentinel(list.loadMore, "600px");

  return (
    <div className={cn(PAGE, "pb-16")}>
      <PageHeading
        eyebrow={t("count", { count: list.total })}
        title={t("title")}
        aside={<SearchField value={list.search} onChange={list.setSearch} placeholder={t("search")} className="md:w-[320px]" />}
      />

      <div className="mt-5 flex items-center justify-between gap-3 md:mt-6">
        <SegmentedTabs
          value={list.tab}
          onChange={list.setTab}
          items={[
            { value: "all", label: t("all"), count: list.total },
            { value: "live", label: t("live"), count: list.live.size },
          ]}
        />
        <Link href="/players/all" className={cn("shrink-0 rounded-sm text-sm font-semibold text-muted-foreground transition-colors hover:text-brand", FOCUS_RING)}>
          {t("allLink")}
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 md:mt-5 md:gap-4 lg:grid-cols-4">
        {list.isLoading ? (
          <TileSkeletons count={8} />
        ) : (
          list.visible.map((p) => (
            <PlayerTile
              key={p.id}
              player={p}
              rank={p.rank ?? list.ranked.indexOf(p) + 1}
              live={list.live.has(p.slug)}
              locale={locale}
              liveLabel={t("live")}
              action={<SubscribePlayerButton playerId={p.id} className="hidden md:inline-flex" />}
            />
          ))
        )}
        {list.isFetchingNextPage && <TileSkeletons count={4} />}
      </div>
      <div ref={sentinelRef} className="h-px" />

      {!list.isLoading && list.visible.length === 0 && <p className="py-16 text-center text-muted-foreground">{t("empty")}</p>}
    </div>
  );
};
