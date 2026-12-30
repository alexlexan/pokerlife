"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useStreams } from "@/hooks/use-streams";
import { LiveTile } from "@/components/streams/live-tile";
import { PageHeading } from "@/components/ui/page-heading";
import { LiveDot } from "@/components/ui/live-badge";
import { Tile } from "@/components/ui/tile";
import { ChannelRow } from "@/components/streams/channel-row";
import { localeStreamsFirst } from "@/lib/derive";
import { formatNumber } from "@/lib/format";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

// one column on phones: two 50%-wide tiles are too narrow for the name and stream title
const GRID = "grid grid-cols-1 auto-rows-[220px] gap-2.5 sm:grid-cols-2 md:gap-4 lg:grid-cols-3 lg:auto-rows-[250px]";

export function StreamsView() {
  const t = useTranslations("streams");
  const locale = useLocale();
  const format = useFormatter();
  const { data, isLoading } = useStreams();
  // The site's language first, then the API order: tournament broadcasts > players > streamers, then viewers.
  const streams = localeStreamsFirst(data ?? [], locale);
  const live = streams.filter((s) => s.isLive);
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
              {t("totalWatching")} <b className="num text-base text-foreground">{formatNumber(format, watching)}</b>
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
                className={cn("animate-pulse rounded-tile bg-surface-2", i === 0 && "sm:col-span-2 lg:row-span-2")}
              />
            ))}
          </div>
        ) : live.length === 0 ? (
          <>
            <Tile className="px-6 py-12 text-center md:py-16">
              <h2 className="text-xl md:text-2xl">{t("empty")}</h2>
              {streams.length > 0 && (
                <p className="mx-auto mt-2 max-w-[440px] text-sm text-muted-foreground">{t("emptyHint")}</p>
              )}
            </Tile>
            {streams.length > 0 && (
              <section className="mt-8">
                <div className="mb-3 flex items-baseline gap-3">
                  <h2 className="text-lg md:text-xl">{t("channels")}</h2>
                  <span className="eyebrow">{streams.length}</span>
                </div>
                <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {streams.map((stream) => (
                    <li key={stream.slug}>
                      <ChannelRow stream={stream} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        ) : (
          <div className={GRID}>
            {live.map((stream, i) => (
              <LiveTile
                key={stream.slug}
                stream={stream}
                size={i === 0 ? "lg" : "md"}
                className={i === 0 ? "sm:col-span-2 lg:row-span-2" : undefined}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
