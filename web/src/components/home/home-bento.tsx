"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useStreams } from "@/hooks/use-streams";
import { MonthPlayerTile, useMonthPlayers } from "@/entities/player";
import { useNow } from "@/shared/lib";
import { LiveTile } from "@/components/streams/live-tile";
import { Tile } from "@/components/ui/tile";
import { NextEventTile } from "./next-event-tile";
import { LatestNewsTile } from "./latest-news-tile";
import { slugGradient, topLiveStream } from "@/lib/derive";
import type { Festival } from "@/types/api";

/** `festival`: «Ближайшее событие», picked on the server (home page) so the tile is in the first HTML. */
export function HomeBento({ festival }: { festival: Festival | null }) {
  const t = useTranslations("home");
  const locale = useLocale();
  const { data: streams, isLoading } = useStreams();
  const { data: monthPlayers } = useMonthPlayers();
  const now = useNow();

  const live = topLiveStream(streams ?? [], locale);
  const leader = monthPlayers?.[0] ?? null;

  return (
    <section className="mt-4 grid gap-3 md:gap-4 lg:grid-cols-12">
      <div className="h-[236px] md:h-[452px] lg:col-span-8">
        {isLoading ? (
          <div className="h-full animate-pulse rounded-tile bg-surface-2" />
        ) : live ? (
          <LiveTile stream={live} size="lg" className="h-full" />
        ) : (
          <LatestNewsTile
            className="h-full"
            fallback={
              <Tile
                className="flex h-full flex-col justify-end gap-3 p-6 text-white md:p-8"
                style={{ background: slugGradient("pokerlife") }}
              >
                <h2 className="max-w-[520px] text-2xl leading-tight md:text-[34px]">{t("noLive")}</h2>
                <Link href="/streams" className="text-sm font-semibold text-white/80 hover:text-white">
                  {t("allStreams")}
                </Link>
              </Tile>
            }
          />
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-2 md:gap-4 lg:col-span-4 lg:h-[452px] lg:grid-cols-1 lg:grid-rows-2">
        {leader && (
          <div className="h-[200px] md:h-[217px] lg:h-auto">
            <MonthPlayerTile player={leader} locale={locale} />
          </div>
        )}
        {festival && (
          <div className="h-[200px] md:h-[217px] lg:h-auto">
            <NextEventTile festival={festival} locale={locale} label={t("nextEvent")} now={now} />
          </div>
        )}
      </div>
    </section>
  );
}
