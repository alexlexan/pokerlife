"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePlayers } from "@/hooks/use-players";
import { useStreams } from "@/hooks/use-streams";
import { PlayerTile } from "@/components/players/player-tile";
import { PageHeading } from "@/components/ui/page-heading";
import { SearchField } from "@/components/ui/search-field";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { livePlayerSlugs, rankByEarnings } from "@/lib/derive";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Tab = "all" | "live";

export default function PlayersPage() {
  const t = useTranslations("players");
  const locale = useLocale();
  const { data: players, isLoading } = usePlayers();
  const { data: streams } = useStreams();
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<Tab>("all");

  const ranked = useMemo(() => rankByEarnings(players ?? []), [players]);
  const live = useMemo(() => livePlayerSlugs(streams ?? []), [streams]);
  const query = search.trim().toLowerCase();
  const visible = ranked.filter((p) => {
    if (tab === "live" && !live.has(p.slug)) return false;
    if (!query) return true;
    return [p.nameEn, p.nameRu ?? ""].some((n) => n.toLowerCase().includes(query));
  });

  return (
    <div className={cn(PAGE, "pb-16")}>
      <PageHeading
        eyebrow={t("count", { count: ranked.length })}
        title={t("title")}
        aside={<SearchField value={search} onChange={setSearch} placeholder={t("search")} className="md:w-[320px]" />}
      />

      <SegmentedTabs
        className="mt-5 md:mt-6"
        value={tab}
        onChange={setTab}
        items={[
          { value: "all", label: t("all"), count: ranked.length },
          { value: "live", label: t("live"), count: live.size },
        ]}
      />

      <div className="mt-4 grid grid-cols-2 gap-2.5 md:mt-5 md:gap-4 lg:grid-cols-4">
        {isLoading
          ? Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-[3/4] animate-pulse rounded-[22px] bg-surface-2" />
            ))
          : visible.map((p) => (
              <PlayerTile
                key={p.id}
                player={p}
                rank={ranked.indexOf(p) + 1}
                live={live.has(p.slug)}
                locale={locale}
                liveLabel={t("live")}
              />
            ))}
      </div>

      {!isLoading && visible.length === 0 && (
        <p className="py-16 text-center text-muted-foreground">{t("empty")}</p>
      )}
    </div>
  );
}
