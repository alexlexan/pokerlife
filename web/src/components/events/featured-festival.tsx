"use client";
import { pill } from "@/components/ui/pill";

import { RemoteImage } from "@/components/ui/remote-image";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useNow } from "@/shared/lib";
import { cn } from "@/lib/utils";
import type { Festival } from "@/types/api";
import { Tile } from "@/components/ui/tile";
import { LiveBadge } from "@/components/ui/live-badge";
import { GlassPill } from "@/components/ui/glass-pill";
import { festivalDayProgress, festivalMinBuyIn, localName, slugGradient } from "@/lib/derive";
import { formatDateRange, formatMoney, formatNumber } from "@/lib/format";

export function FeaturedFestival({ festival, locale }: { festival: Festival; locale: string }) {
  const t = useTranslations("events");
  const format = useFormatter();
  const name = localName(festival, locale);
  const now = useNow();
  const progress = now !== null ? festivalDayProgress(festival, now) : null;
  const buyIn = festivalMinBuyIn(festival);
  // Live numbers only where we have them; the free slots take the static ones — never a row of «—»
  // (prizePool/entries sum only the events with results, playersLeft is entered by hand).
  const datesLabel = t("dates");
  const live = [
    festival.entries != null && [t("entries"), formatNumber(format, festival.entries), false],
    festival.prizePool != null && [t("prizePool"), formatMoney(festival.prizePool, "USD", locale, true), true],
    festival.playersLeft != null && [t("playersLeft"), String(festival.playersLeft), false],
  ].filter(Boolean) as [string, string, boolean][];
  const fixed: [string, string, boolean][] = [
    [t("tournaments"), String(festival.events.length), false],
    ...(buyIn ? [[t("buyIn"), formatMoney(buyIn.amount, buyIn.currency, locale, true), true] as [string, string, boolean]] : []),
    [datesLabel, formatDateRange(festival.startDate, festival.endDate, locale) || "—", false],
  ];
  // the last free slots — dates stay, the tournament count goes first
  const free = 3 - live.length;
  const stats = [...live, ...(free > 0 ? fixed.slice(-free) : [])];

  return (
    <Tile className="grid md:h-[300px] md:grid-cols-[1.1fr_1fr]">
      <div className="relative h-[180px] md:h-auto" style={{ background: slugGradient(festival.slug) }}>
        {festival.coverUrl && (
          <RemoteImage src={festival.coverUrl} alt={name} fill preload sizes="(min-width: 768px) 640px, 100vw" className="object-cover" />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(0deg,rgb(10_9_16/0.6),transparent_60%)] md:bg-[linear-gradient(90deg,transparent_55%,var(--surface))]" />
        <div className="absolute left-4 top-4 flex gap-2 md:left-5 md:top-5">
          <LiveBadge label={t("ongoing")} />
          {progress && <GlassPill>{t("dayOf", progress)}</GlassPill>}
        </div>
      </div>
      <div className="flex flex-col p-5 md:px-[30px] md:py-7">
        {festival.location && <span className="eyebrow">{festival.location}</span>}
        <h2 className="mt-2.5 text-2xl leading-tight md:text-[34px]">
          <Link href={`/events/${festival.slug}`} className="hover:underline">{name}</Link>
        </h2>
        <div className="mt-5 grid grid-cols-3 gap-4 md:mt-auto">
          {stats.map(([label, value, accent]) => {
            const isDates = label === datesLabel;
            return (
              <div key={label} className="min-w-0">
                <div className="eyebrow tracking-[0.1em]">{label}</div>
                <div
                  className={cn(
                    "num mt-1.5 text-lg",
                    isDates ? "md:pt-1.5 md:text-base" : "truncate md:text-[26px]",
                    accent && "text-brand",
                  )}
                >
                  {value}
                </div>
              </div>
            );
          })}
        </div>
        <Link
          href="/streams"
          className={cn(pill({ tone: "solid", size: "md" }), "mt-5 w-fit md:mt-6")}
        >
          {t("watch")}
        </Link>
      </div>
    </Tile>
  );
}
