"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useStreams } from "@/hooks/use-streams";
import { useMonthPlayers } from "@/hooks/use-players";
import { useFestivals } from "@/hooks/use-festivals";
import { useNow } from "@/hooks/use-now";
import { LiveTile } from "@/components/streams/live-tile";
import { Tile } from "@/components/ui/tile";
import { MonthPlayerTile } from "./month-player-tile";
import { NextEventTile } from "./next-event-tile";
import { nextFestival, slugGradient, topLiveStream } from "@/lib/derive";

export function HomeBento() {
  const t = useTranslations("home");
  const locale = useLocale();
  const { data: streams, isLoading } = useStreams();
  const { data: monthPlayers } = useMonthPlayers();
  const { data: festivals } = useFestivals("UPCOMING");
  const now = useNow();

  const live = topLiveStream(streams ?? []);
  const leader = monthPlayers?.[0] ?? null;
  const next = now !== null ? nextFestival(festivals ?? [], now) : null;

  return (
    <section className="mt-4 grid gap-3 md:gap-4 lg:grid-cols-12">
      <div className="h-[236px] md:h-[452px] lg:col-span-8">
        {isLoading ? (
          <div className="h-full animate-pulse rounded-tile bg-surface-2" />
        ) : live ? (
          <LiveTile stream={live} size="lg" className="h-full" />
        ) : (
          <Tile
            className="flex h-full flex-col justify-end gap-3 p-6 text-white md:p-8"
            style={{ background: slugGradient("pokerlife") }}
          >
            <h2 className="max-w-[520px] text-2xl leading-tight md:text-[34px]">{t("noLive")}</h2>
            <Link href="/streams" className="text-sm font-semibold text-white/80 hover:text-white">
              {t("allStreams")}
            </Link>
          </Tile>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-2 md:gap-4 lg:col-span-4 lg:h-[452px] lg:grid-cols-1 lg:grid-rows-2">
        {leader && (
          <div className="h-[200px] md:h-[217px] lg:h-auto">
            <MonthPlayerTile player={leader} locale={locale} label={t("monthPlayer")} now={now} />
          </div>
        )}
        {next && now !== null && (
          <div className="h-[200px] md:h-[217px] lg:h-auto">
            <NextEventTile festival={next} locale={locale} label={t("nextEvent")} now={now} />
          </div>
        )}
      </div>
    </section>
  );
}
