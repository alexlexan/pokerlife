import { useFormatter, useTranslations } from "next-intl";
import type { Festival } from "@/types/api";
import { Link } from "@/i18n/navigation";
import { Tile } from "@/components/ui/tile";
import { festivalHeadline, festivalPhase, localName } from "@/lib/derive";
import { formatDateRange, formatMoney, formatMonthShort } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FOCUS_RING } from "@/lib/ui";

/**
 * The home festival tile (homeFestival) as a ticket: date stub on the left, the festival and its guarantee on the right.
 * Rendered on the server too; only the phase caption ("через 3 дня", "идёт, день 2 из 12") waits for the
 * client clock (`now` is null during SSR and hydration), so the markup never mismatches.
 */
export function NextEventTile({ festival, locale, label, now }: { festival: Festival; locale: string; label: string; now: number | null }) {
  const t = useTranslations("home.ticket");
  const tEvents = useTranslations("events");
  const format = useFormatter();
  const name = localName(festival, locale);
  const href = `/events/${festival.slug}`;
  const start = festival.startDate ? new Date(festival.startDate) : null;
  const headline = festivalHeadline(festival);
  const phase = now !== null ? festivalPhase(festival, now) : null;
  const place = [festival.location ?? festival.country, festival.venue].filter(Boolean).join(" · ");
  const count = festival.events.length > 0 ? tEvents("eventsCount", { count: festival.events.length }) : null;
  const phaseText =
    phase?.kind === "today" ? t("today")
    : phase?.kind === "in" ? t("in", { count: phase.days })
    : phase?.kind === "running" ? t("running", { day: phase.day, total: phase.total })
    : null;
  const caption = [headline ? t(headline.kind) : t("dates"), phaseText].filter(Boolean).join(" · ");

  return (
    <Tile className="group grid h-full grid-cols-[84px_1fr] sm:grid-cols-[96px_1fr]">
      <div className="flex flex-col items-center justify-center border-r-2 border-dashed border-[rgb(10_9_16/0.35)] bg-[linear-gradient(160deg,var(--accent-brand),color-mix(in_srgb,var(--accent-brand)_55%,var(--live)))] px-1 text-center text-brand-foreground">
        {start ? (
          <>
            <span className="num text-[38px] leading-none sm:text-[42px]">{start.getUTCDate()}</span>
            <span className="mt-0.5 text-xs font-extrabold tracking-[0.14em]">{formatMonthShort(format, start)}</span>
            {festival.endDate && festival.endDate.slice(0, 10) !== festival.startDate!.slice(0, 10) && (
              <span className="mt-2.5 text-2xs font-bold opacity-80">
                {t("until", { date: formatDateRange(festival.endDate, null, locale) })}
              </span>
            )}
          </>
        ) : (
          <span className="num text-[38px] leading-none">?</span>
        )}
      </div>
      <div className="flex min-w-0 flex-col px-3.5 py-3 sm:px-4 sm:py-3.5">
        <span className="eyebrow truncate text-2xs">{label}</span>
        <h3 className="mt-1.5 line-clamp-2 text-[17px] leading-[1.15]">
          {/* The whole ticket is the link: the title's ::after stretches over the tile. */}
          <Link href={href} className={cn(FOCUS_RING, "rounded-sm group-hover:underline after:absolute after:inset-0")}>{name}</Link>
        </h3>
        {(place || count) && (
          // The venue gets cut, never the tournament count.
          <div className="mt-0.5 flex min-w-0 text-xs text-muted-foreground">
            {place && <span className="truncate">{place}</span>}
            {count && <span className="shrink-0 whitespace-pre">{place ? ` · ${count}` : count}</span>}
          </div>
        )}
        <div className="mt-auto pt-2">
          <div className="num truncate text-2xl leading-none text-brand">
            {headline
              ? formatMoney(headline.amount, headline.currency, locale)
              : formatDateRange(festival.startDate, festival.endDate, locale) || "—"}
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <span className="line-clamp-2 min-w-0 text-xs-plus leading-snug text-muted-foreground">{caption}</span>
            <span className="shrink-0 text-xs font-bold text-brand group-hover:underline">{t("schedule")}</span>
          </div>
        </div>
      </div>
    </Tile>
  );
}
