"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { usePlayersPages } from "@/hooks/use-players";
import { playersCountQuery } from "@/lib/queries";
import { useStreams } from "@/hooks/use-streams";
import { PlayerTile } from "@/components/players/player-tile";
import { PageHeading } from "@/components/ui/page-heading";
import { SearchField } from "@/components/ui/search-field";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { livePlayerSlugs, rankByEarnings } from "@/lib/derive";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Tab = "all" | "live";

export function PlayersView() {
  const t = useTranslations("players");
  const locale = useLocale();
  const { data: streams } = useStreams();
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  // the list is paged on the server, so a search asks the server (loaded tiles still filter instantly below)
  const serverQuery = useDeferredValue(search.trim());
  const { data, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage } = usePlayersPages(serverQuery);

  // the heading counts every player, not only the pages loaded so far
  const { data: count } = useQuery({ ...playersCountQuery(serverQuery), placeholderData: keepPreviousData });

  const ranked = useMemo(() => rankByEarnings(data?.pages.flat() ?? []), [data]);
  const live = useMemo(() => livePlayerSlugs(streams ?? []), [streams]);
  const total = Math.max(count?.total ?? 0, ranked.length);
  const query = search.trim().toLowerCase();
  const visible = ranked.filter((p) => {
    if (tab === "live" && !live.has(p.slug)) return false;
    if (!query) return true;
    return [p.nameEn, p.nameRu ?? ""].some((n) => n.toLowerCase().includes(query));
  });

  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) fetchNextPage();
      },
      { rootMargin: "600px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <div className={cn(PAGE, "pb-16")}>
      <PageHeading
        eyebrow={t("count", { count: total })}
        title={t("title")}
        aside={<SearchField value={search} onChange={setSearch} placeholder={t("search")} className="md:w-[320px]" />}
      />

      <SegmentedTabs
        className="mt-5 md:mt-6"
        value={tab}
        onChange={setTab}
        items={[
          { value: "all", label: t("all"), count: total },
          { value: "live", label: t("live"), count: live.size },
        ]}
      />

      <div className="mt-4 grid grid-cols-2 gap-2.5 md:mt-5 md:gap-4 lg:grid-cols-4">
        {isLoading
          ? Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-[3/4] animate-pulse rounded-tile bg-surface-2" />
            ))
          : visible.map((p) => (
              <PlayerTile
                key={p.id}
                player={p}
                rank={p.rank ?? ranked.indexOf(p) + 1}
                live={live.has(p.slug)}
                locale={locale}
                liveLabel={t("live")}
              />
            ))}
        {isFetchingNextPage &&
          Array.from({ length: 4 }).map((_, i) => (
            <div key={`more-${i}`} className="aspect-[3/4] animate-pulse rounded-tile bg-surface-2" />
          ))}
      </div>
      <div ref={sentinel} className="h-px" />

      {!isLoading && visible.length === 0 && (
        <p className="py-16 text-center text-muted-foreground">{t("empty")}</p>
      )}
    </div>
  );
}
