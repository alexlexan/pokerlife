"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useEventResults } from "@/hooks/use-festivals";
import { FestivalResultRow } from "./festival-result-row";

/**
 * Rows of one event's results: `children` are the server-rendered top rows; «Show all (N)» loads the
 * full table page by page and renders it here.
 */
export function ResultRowsMore({
  festivalSlug, eventSlug, total, shown, currency, children,
}: { festivalSlug: string; eventSlug: string; total: number; shown: number; currency: string; children: ReactNode }) {
  const t = useTranslations("events");
  const tp = useTranslations("players");
  const locale = useLocale();
  const [expanded, setExpanded] = useState(false);
  const fetchAll = expanded && total > shown;
  const full = useEventResults(festivalSlug, eventSlug, fetchAll);
  const rows = fetchAll && full.data ? full.data.pages.flat() : null;
  const more = "w-full cursor-pointer border-t border-ink/7 py-3.5 text-center text-13 font-semibold text-brand disabled:opacity-60";

  return (
    <>
      <ul>
        {rows
          ? rows.map((r) => <FestivalResultRow key={r.id} result={r} currency={currency} locale={locale} placeLabel={t("place")} />)
          : children}
      </ul>
      {!expanded && total > shown && (
        <button type="button" onClick={() => setExpanded(true)} className={more}>
          {t("showAllResults", { count: total })}
        </button>
      )}
      {fetchAll && full.hasNextPage && (
        <button type="button" onClick={() => full.fetchNextPage()} disabled={full.isFetchingNextPage} className={more}>
          {tp("showMore")}
        </button>
      )}
    </>
  );
}
