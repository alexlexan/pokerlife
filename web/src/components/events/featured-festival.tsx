"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useNow } from "@/hooks/use-now";
import { cn } from "@/lib/utils";
import type { Festival } from "@/types/api";
import { Tile } from "@/components/ui/tile";
import { LiveBadge } from "@/components/ui/live-badge";
import { GlassPill } from "@/components/ui/glass-pill";
import { festivalDayProgress, festivalMinBuyIn, formatCount, formatDateRange, formatMoney, slugGradient } from "@/lib/derive";

export function FeaturedFestival({ festival, locale }: { festival: Festival; locale: string }) {
  const t = useTranslations("events");
  const name = (locale === "ru" && festival.nameRu) || festival.nameEn;
  const now = useNow();
  const progress = now !== null ? festivalDayProgress(festival, now) : null;
  const buyIn = festivalMinBuyIn(festival);
  const hasLiveStats = festival.entries != null || festival.prizePool != null || festival.playersLeft != null;
  const stats: [string, string, boolean][] = hasLiveStats
    ? [
        [t("entries"), festival.entries != null ? formatCount(festival.entries, locale) : "—", false],
        [t("prizePool"), festival.prizePool != null ? formatMoney(festival.prizePool, buyIn?.currency ?? "USD", locale, true) : "—", true],
        [t("playersLeft"), festival.playersLeft != null ? String(festival.playersLeft) : "—", false],
      ]
    : [
        [t("tournaments"), String(festival.events.length), false],
        [t("buyIn"), buyIn ? formatMoney(buyIn.amount, buyIn.currency, locale, true) : "—", true],
        [t("dates"), formatDateRange(festival.startDate, festival.endDate, locale) || "—", false],
      ];

  return (
    <Tile className="grid md:h-[300px] md:grid-cols-[1.1fr_1fr]">
      <div className="relative h-[180px] md:h-auto" style={{ background: slugGradient(festival.slug) }}>
        {festival.coverUrl && (
          <Image src={festival.coverUrl} alt={name} fill sizes="(min-width: 768px) 640px, 100vw" unoptimized className="object-cover" />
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
          {stats.map(([label, value, accent], i) => {
            const isDates = !hasLiveStats && i === 2;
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
          className="mt-5 inline-flex h-11 w-fit items-center rounded-full bg-brand px-5 text-sm font-semibold text-brand-foreground transition-opacity hover:opacity-90 md:mt-6"
        >
          {t("watch")}
        </Link>
      </div>
    </Tile>
  );
}
