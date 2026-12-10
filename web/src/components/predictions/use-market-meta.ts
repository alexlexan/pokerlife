"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useNow } from "@/hooks/use-now";
import { localName, shortSeriesName } from "@/lib/derive";
import { formatDate } from "@/lib/format";
import { acceptsStakes } from "@/lib/markets";
import type { Market } from "@/types/api";

/**
 * What a market card and the market page show above the question: the series label and the status line.
 * `open` / `closed` are effective on the client: an OPEN market past closesAt reads as closed without a refetch.
 */
export function useMarketMeta(market: Pick<Market, "status" | "closesAt" | "festival">) {
  const t = useTranslations("predictions");
  const format = useFormatter();
  const locale = useLocale();
  const now = useNow();
  const f = market.festival;
  const series = f ? f.series || shortSeriesName(localName(f, locale)) : null;
  const open = acceptsStakes(market, now);
  const closed = market.status === "CLOSED" || (market.status === "OPEN" && !open);
  const status = open
    ? t("closesIn", { time: formatDate(format, market.closesAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) })
    : closed
      ? t("closed")
      : market.status === "VOID"
        ? t("void")
        : t("resolved");
  return { series, seriesFull: f ? localName(f, locale) : null, status, open, closed };
}
