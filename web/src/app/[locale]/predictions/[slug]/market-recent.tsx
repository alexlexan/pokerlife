"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { UserAvatar, UserName, lookOf } from "@/entities/user";
import { Tile } from "@/components/ui/tile";
import { useNow } from "@/shared/lib";
import { formatNumber, formatRelative } from "@/lib/format";
import { outcomeLabel } from "@/lib/markets";
import type { MarketDetail } from "@/types/api";

/** «Latest predictions» on a market page: who, on what, how much, how long ago. */
export function MarketRecent({ market }: { market: MarketDetail }) {
  const t = useTranslations("predictions");
  const tFeed = useTranslations("feed");
  const format = useFormatter();
  const locale = useLocale();
  const now = useNow();
  if (market.recent.length === 0) return null;
  const label = (id: string) => {
    const o = market.outcomes.find((x) => x.id === id);
    return o ? outcomeLabel(o, locale) : "";
  };

  return (
    <Tile className="p-5">
      <h2 className="text-lg">{t("recent")}</h2>
      <ul className="mt-2 flex flex-col">
        {market.recent.map((r, i) => {
          const name = r.user?.name ?? "—";
          return (
            <li key={i} className="flex items-center gap-3 border-t border-ink/8 py-2.5 text-13 first:border-t-0">
              <UserAvatar src={r.user?.image} name={name} look={lookOf(r.user)} size={28} />
              <span className="min-w-0 flex-1 truncate">
                <UserName name={name} look={lookOf(r.user)} className="max-w-full font-semibold" />
                <span className="text-muted-foreground"> · {label(r.outcomeId)}</span>
              </span>
              <span className="num shrink-0 text-sm text-live">{formatNumber(format, r.amount)}</span>
              {now !== null && (
                <span className="w-12 shrink-0 text-right text-xs text-muted-foreground">{formatRelative(format, r.createdAt, now, tFeed("justNow"))}</span>
              )}
            </li>
          );
        })}
      </ul>
    </Tile>
  );
}
