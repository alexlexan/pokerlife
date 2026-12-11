"use client";

import { ArrowRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { useNow } from "@/hooks/use-now";
import { formatDate } from "@/lib/format";
import { marketOfDay, marketQuestion, outcomeLabel } from "@/lib/markets";
import { marketsQuery } from "@/lib/queries";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { MarketOutcome } from "@/types/api";

const SHOWN = 2;

/**
 * «Прогноз дня»: a strip under the home bento with the open market that has the biggest pool — the question, its
 * top two outcomes and a link to the market. Prefetched on the server (home page), so it is in the first HTML;
 * nothing at all when no market takes stakes.
 */
export function MarketOfDay({ className }: { className?: string }) {
  const t = useTranslations("predictions");
  const format = useFormatter();
  const locale = useLocale();
  const now = useNow();
  const { data } = useQuery(marketsQuery("open"));
  const market = marketOfDay(data?.markets, now);
  if (!market) return null;

  const shown = [...market.outcomes].sort((a, b) => b.pool - a.pool).slice(0, SHOWN);
  const more = market.outcomes.length - shown.length;
  const until = t("until", { date: formatDate(format, market.closesAt, { day: "numeric", month: "short" }) });
  const count = t("predictionsCount", { count: market.predictions });

  return (
    <Link
      href={`/predictions/${market.slug}`}
      className={cn(
        "group flex flex-col gap-3 rounded-tile border border-brand/45 bg-brand/6 p-4 transition-colors hover:border-brand/70 md:flex-row md:items-center md:gap-5 md:px-5 md:py-4",
        FOCUS_RING,
        className,
      )}
    >
      <div className="min-w-0 md:flex-1">
        <h2 className="line-clamp-2 text-base leading-tight md:truncate md:text-lg">{marketQuestion(market, locale)}</h2>
        <p className="mt-1 truncate text-xs-plus text-muted-foreground md:text-xs">
          <span className="font-semibold text-brand">{t("ofDay")}</span>
          <span className="hidden md:inline"> · {t("ofDayPool", { count: market.pool })}</span> · {count} · {until}
        </p>
      </div>
      <div className="flex min-w-0 items-center gap-2 md:shrink-0">
        {shown.map((o) => (
          <OutcomePill key={o.id} outcome={o} locale={locale} />
        ))}
        {more > 0 && (
          <span className="hidden h-9 shrink-0 items-center rounded-full bg-surface-2/70 px-3 text-xs font-semibold text-muted-foreground md:flex">
            {t("more", { count: more })}
          </span>
        )}
        <span className="ml-1 hidden h-9 shrink-0 items-center rounded-full bg-brand px-4 text-13 font-semibold text-brand-foreground transition-opacity group-hover:opacity-88 md:flex">
          {t("makePrediction")}
        </span>
        <span aria-hidden className="ml-auto grid size-9 shrink-0 place-items-center rounded-full bg-brand text-brand-foreground md:hidden">
          <ArrowRight className="size-4" />
        </span>
      </div>
    </Link>
  );
}

function OutcomePill({ outcome, locale }: { outcome: MarketOutcome; locale: string }) {
  const label = outcomeLabel(outcome, locale);
  return (
    <span className="flex h-9 min-w-0 items-center gap-1.5 rounded-full bg-surface-2/70 pl-1.5 pr-3 text-xs md:max-w-48">
      {outcome.player ? <Avatar src={outcome.player.photoUrl} name={label} className="size-6 text-2xs" /> : <span className="w-0.5" />}
      <span className="truncate font-semibold">{label}</span>
      <span className="num shrink-0 font-bold text-brand">{outcome.pct}%</span>
    </span>
  );
}
