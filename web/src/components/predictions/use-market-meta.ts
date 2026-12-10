"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { localName, shortSeriesName } from "@/lib/derive";
import { formatDate } from "@/lib/format";
import type { Market } from "@/types/api";

/** What a market card and the market page show above the question: the series label and the status line. */
export function useMarketMeta(market: Pick<Market, "status" | "closesAt" | "festival">) {
  const t = useTranslations("predictions");
  const format = useFormatter();
  const locale = useLocale();
  const f = market.festival;
  const series = f ? f.series || shortSeriesName(localName(f, locale)) : null;
  const status =
    market.status === "OPEN"
      ? t("closesIn", { time: formatDate(format, market.closesAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) })
      : market.status === "CLOSED"
        ? t("closed")
        : market.status === "VOID"
          ? t("void")
          : t("resolved");
  return { series, seriesFull: f ? localName(f, locale) : null, status };
}
