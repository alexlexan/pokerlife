import { RemoteImage } from "@/components/ui/remote-image";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Festival } from "@/types/api";
import { Tile } from "@/components/ui/tile";
import { GlassPill } from "@/components/ui/glass-pill";
import { festivalMinBuyIn, localName, slugGradient } from "@/lib/derive";
import { formatDateRange, formatMoney, formatMonthShort } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FOCUS_RING } from "@/lib/ui";

export function EventTile({ festival, locale }: { festival: Festival; locale: string }) {
  const t = useTranslations("events");
  const format = useFormatter();
  const name = localName(festival, locale);
  const start = festival.startDate ? new Date(festival.startDate) : null;
  const month = start ? formatMonthShort(format, start) : "";
  const buyIn = festivalMinBuyIn(festival);
  const meta: [string, string][] = [
    [t("buyIn"), buyIn ? formatMoney(buyIn.amount, buyIn.currency, locale, buyIn.amount >= 10000) : "—"],
    festival.guarantee != null
      ? [t("guarantee"), formatMoney(festival.guarantee, festival.guaranteeCurrency ?? buyIn?.currency ?? "USD", locale, true)]
      : [t("tournaments"), String(festival.events.length)],
    [t("dates"), formatDateRange(festival.startDate, festival.endDate, locale) || "—"],
  ];

  return (
    <Link href={`/events/${festival.slug}`} className={cn(FOCUS_RING, "block rounded-tile")}>
    <Tile className="transition-transform motion-safe:hover:-translate-y-[3px]">
      <div className="relative aspect-video overflow-hidden" style={{ background: slugGradient(festival.slug) }}>
        {festival.coverUrl && (
          <>
            <RemoteImage src={festival.coverUrl} alt={name} fill sizes="(min-width: 1024px) 400px, 100vw" className="object-cover" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,rgb(10_9_16/0.6))]" />
          </>
        )}
        <span className="absolute inset-x-5 bottom-4 line-clamp-2 pr-16 font-display text-2xl font-bold leading-none tracking-[-0.03em] text-white/90 md:text-[28px]">
          {!festival.coverUrl && (festival.location ?? festival.series ?? name)}
        </span>
        <GlassPill
          className={cn(
            "absolute left-3 top-3 px-2.5 py-1 text-xs-plus",
            festival.status === "ONGOING" && "border-transparent bg-live text-live-foreground",
          )}
        >
          {t(`status.${festival.status}`)}
        </GlassPill>
        {start && (
          <div className="glass absolute bottom-3 right-3 flex h-14 w-[52px] flex-col items-center justify-center rounded-[14px] leading-none">
            <b className="num text-xl">{String(start.getUTCDate()).padStart(2, "0")}</b>
            <span className="mt-1 text-2xs opacity-75">{month}</span>
          </div>
        )}
      </div>
      <div className="px-4 pb-4 pt-3.5 md:px-[18px] md:pb-[18px] md:pt-4">
        {(festival.series || festival.country) && (
          <span className="eyebrow block truncate">{[festival.series, festival.country].filter(Boolean).join(" · ")}</span>
        )}
        <h3 className="mb-3.5 mt-1.5 line-clamp-2 text-lg leading-tight">{name}</h3>
        <div className="grid grid-cols-3 gap-2 border-t border-ink/8 pt-3">
          {meta.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <span className="block text-xs-plus text-muted-foreground">{label}</span>
              <b className="num block truncate text-sm">{value}</b>
            </div>
          ))}
        </div>
      </div>
    </Tile>
    </Link>
  );
}
