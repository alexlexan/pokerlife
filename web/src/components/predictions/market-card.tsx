"use client";

import { Coins } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Tile } from "@/components/ui/tile";
import { formatNumber } from "@/lib/format";
import { marketQuestion } from "@/lib/markets";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { Market, MyStake } from "@/types/api";
import { OutcomeRow, type OutcomeState } from "./outcome-row";
import { useMarketMeta } from "./use-market-meta";

/**
 * A market as a card (predictions list, series tab, home feed): series + status, the question, the biggest
 * `limit` outcomes, pool and prediction count. The whole card links to the market page.
 */
export function MarketCard({ market, mine, limit = 3, className }: { market: Market; mine?: MyStake[]; limit?: number; className?: string }) {
  const t = useTranslations("predictions");
  const format = useFormatter();
  const locale = useLocale();
  const meta = useMarketMeta(market);

  const staked = new Map<string, number>();
  for (const s of mine ?? []) staked.set(s.outcome.id, (staked.get(s.outcome.id) ?? 0) + s.amount);
  const shown = [...market.outcomes].sort((a, b) => b.pool - a.pool).slice(0, limit);
  const more = market.outcomes.length - shown.length;
  const stateOf = (id: string): OutcomeState => (market.status === "RESOLVED" ? (id === market.winnerId ? "won" : "lost") : "default");

  return (
    <Link href={`/predictions/${market.slug}`} className={cn("group block h-full rounded-tile", FOCUS_RING, className)}>
      <Tile className="flex h-full flex-col gap-4 p-5 transition-colors group-hover:border-ink/16">
        <div className="flex min-w-0 items-center gap-2 whitespace-nowrap text-xs font-semibold">
          {meta.series && (
            <span title={meta.seriesFull ?? undefined} className="truncate rounded-full bg-brand/15 px-2.5 py-1 text-xs-plus uppercase tracking-[0.06em] text-brand">
              {meta.series}
            </span>
          )}
          <span className={cn("ml-auto shrink-0", market.status === "CLOSED" ? "text-live" : market.status === "OPEN" ? "text-foreground" : "text-muted-foreground")}>
            {meta.status}
          </span>
        </div>
        <h3 className="text-lg leading-tight md:text-[19px]">{marketQuestion(market, locale)}</h3>
        <div className="flex flex-col gap-2">
          {shown.map((o) => (
            <OutcomeRow key={o.id} outcome={o} locale={locale} state={stateOf(o.id)} stake={staked.get(o.id)} />
          ))}
        </div>
        <footer className="mt-auto flex items-center gap-3 border-t border-ink/8 pt-3.5 text-13 text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Coins className="size-4 text-live" />
            <span className="num text-foreground">{t("pool", { points: formatNumber(format, market.pool) })}</span>
          </span>
          <span>{t("predictionsCount", { count: market.predictions })}</span>
          {more > 0 && <span className="ml-auto font-semibold text-brand">+{more}</span>}
        </footer>
      </Tile>
    </Link>
  );
}
