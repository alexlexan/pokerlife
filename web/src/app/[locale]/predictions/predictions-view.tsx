"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { MarketCard } from "@/components/predictions/market-card";
import { PageHeading } from "@/components/ui/page-heading";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useMyStakes } from "@/hooks/use-points";
import { marketsQuery, type MarketsTab } from "@/lib/queries";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { PredictionsAside } from "./predictions-aside";

type Tab = Exclude<MarketsTab, "all">;
const TAB_LABEL = { open: "tabOpen", closed: "tabClosed", resolved: "tabResolved" } as const;

/** /predictions: tabs by status + a grid of market cards; the aside holds balance, my predictions and leaders. */
export function PredictionsView() {
  const t = useTranslations("predictions");
  const [tab, setTab] = useState<Tab>("open");
  // all three lists (≤ 50 cards each) for the tab counts; the open one is prefetched on the server
  const lists = {
    open: useQuery(marketsQuery("open")),
    closed: useQuery(marketsQuery("closed")),
    resolved: useQuery(marketsQuery("resolved")),
  };
  const { data, isLoading } = lists[tab];
  const { data: mine } = useMyStakes();
  const mineBy = (slug: string) => mine?.stakes.filter((s) => s.market.slug === slug);

  return (
    <div className={cn(PAGE, "pb-16")}>
      <PageHeading
        title={t("title")}
        aside={
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            items={(Object.keys(TAB_LABEL) as Tab[]).map((k) => ({
              value: k,
              label: t(TAB_LABEL[k]),
              count: lists[k].data?.markets.length,
            }))}
          />
        }
      />
      <p className="mt-3 max-w-xl text-15 leading-relaxed text-muted-foreground">{t("subtitle")}</p>

      <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="min-w-0">
          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-[360px] animate-pulse rounded-tile bg-surface-2" />
              ))}
            </div>
          ) : !data?.markets.length ? (
            <p className="py-16 text-center text-muted-foreground">{t("empty")}</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.markets.map((m) => (
                <MarketCard key={m.slug} market={m} mine={mineBy(m.slug)} />
              ))}
            </div>
          )}
        </section>
        <PredictionsAside />
      </div>
    </div>
  );
}
