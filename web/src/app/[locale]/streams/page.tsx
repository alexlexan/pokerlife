"use client";

import { useLocale, useTranslations } from "next-intl";
import { useStreams } from "@/hooks/use-streams";
import { LiveTile } from "@/components/streams/live-tile";
import { PageHeading } from "@/components/ui/page-heading";
import { LiveDot } from "@/components/ui/live-badge";
import { Tile } from "@/components/ui/tile";
import { formatCount, liveStreamsByViewers } from "@/lib/derive";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

const GRID = "grid grid-cols-2 auto-rows-[220px] gap-2.5 md:gap-4 lg:grid-cols-3 lg:auto-rows-[250px]";

export default function StreamsPage() {
  const t = useTranslations("streams");
  const locale = useLocale();
  const { data, isLoading } = useStreams();
  const live = liveStreamsByViewers(data ?? []);
  const watching = live.reduce((sum, s) => sum + (s.viewerCount ?? 0), 0);

  return (
    <div className={cn(PAGE, "pb-16")}>
      <PageHeading
        eyebrow={
          <>
            <LiveDot />
            {t("liveCount", { count: live.length })}
          </>
        }
        title={t("title")}
        aside={
          watching > 0 && (
            <span className="text-sm text-muted-foreground">
              {t("totalWatching")} <b className="num text-base text-foreground">{formatCount(watching, locale)}</b>
            </span>
          )
        }
      />

      <div className="mt-7">
        {isLoading ? (
          <div className={GRID}>
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className={cn("animate-pulse rounded-[22px] bg-surface-2", i === 0 && "col-span-2 lg:row-span-2")}
              />
            ))}
          </div>
        ) : live.length === 0 ? (
          <Tile className="px-6 py-16 text-center text-muted-foreground">{t("empty")}</Tile>
        ) : (
          <div className={GRID}>
            {live.map((stream, i) => (
              <LiveTile
                key={stream.id}
                stream={stream}
                size={i === 0 ? "lg" : "md"}
                className={i === 0 ? "col-span-2 lg:row-span-2" : undefined}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
