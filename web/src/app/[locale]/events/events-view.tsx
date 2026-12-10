"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useFestivals } from "@/hooks/use-festivals";
import { EventTile } from "@/components/events/event-tile";
import { FeaturedFestival } from "@/components/events/featured-festival";
import { PageHeading } from "@/components/ui/page-heading";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { biggestFirst, groupFestivalsByMonth } from "@/lib/derive";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Tab = "UPCOMING" | "FINISHED";

export function EventsView() {
  const t = useTranslations("events");
  const locale = useLocale();
  const [tab, setTab] = useState<Tab>("UPCOMING");
  const { data: festivals, isLoading } = useFestivals(tab);
  const { data: upcoming } = useFestivals("UPCOMING");
  const { data: finished } = useFestivals("FINISHED");
  const { data: ongoing } = useFestivals("ONGOING");

  const list = festivals ?? []; // the API lists past festivals newest first
  const groups = groupFestivalsByMonth(list, locale);
  // The Upcoming tab also carries what is running now: the biggest live series (guarantee / prize pool in USD) as
  // the featured block, the rest as their own section above the months (a series leaves UPCOMING the day it starts,
  // so it must not vanish).
  const live = tab === "UPCOMING" ? biggestFirst(ongoing ?? []) : [];
  const featured = live[0];
  const moreLive = live.slice(1);

  return (
    <div className={cn(PAGE, "pb-16")}>
      <PageHeading
        eyebrow={t("eyebrow")}
        title={t("title")}
        aside={
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            items={[
              {
                value: "UPCOMING",
                label: t("upcoming"),
                count: upcoming && ongoing ? upcoming.length + ongoing.length : upcoming?.length,
              },
              { value: "FINISHED", label: t("past"), count: finished?.length },
            ]}
          />
        }
      />

      {featured && (
        <div className="mt-6 md:mt-7">
          <FeaturedFestival festival={featured} locale={locale} />
        </div>
      )}

      {moreLive.length > 0 && (
        <FestivalSection label={t("ongoing")} count={t("seriesCount", { count: moreLive.length })}>
          {moreLive.map((f) => (
            <EventTile key={f.id} festival={f} locale={locale} />
          ))}
        </FestivalSection>
      )}

      {isLoading ? (
        <div className="mt-9 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-[360px] animate-pulse rounded-tile bg-surface-2" />
          ))}
        </div>
      ) : groups.length === 0 && !featured && moreLive.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">{t("empty")}</p>
      ) : (
        groups.map((group) => (
          <FestivalSection key={group.key} label={group.label} count={t("seriesCount", { count: group.items.length })}>
            {group.items.map((f) => (
              <EventTile key={f.id} festival={f} locale={locale} />
            ))}
          </FestivalSection>
        ))
      )}
    </div>
  );
}

function FestivalSection({ label, count, children }: { label: string; count: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-4 mt-9 flex items-center gap-4">
        <h2 className="text-lg md:text-[22px]">{label}</h2>
        <span className="eyebrow">{count}</span>
        <span className="h-px flex-1 bg-ink/9" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}
