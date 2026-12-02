"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { PlayerResult } from "@/types/api";
import { usePlayerResults } from "@/hooks/use-players";
import { ResultRow } from "@/components/players/result-row";

/**
 * Result rows: `children` are the server-rendered first rows (the profile's recent results); «Show all (N)»
 * shows the rest of `initial` and, when the profile does not hold the whole history, loads it from the
 * API page by page.
 */
export function ResultHistory({
  slug, online, initial, total, shownCount, children,
}: { slug: string; online: boolean; initial: PlayerResult[]; total: number; shownCount: number; children: ReactNode }) {
  const t = useTranslations("players");
  const locale = useLocale();
  const [expanded, setExpanded] = useState(false);
  const fetchAll = expanded && total > initial.length;
  const history = usePlayerResults(slug, online, fetchAll);
  const rows = fetchAll && history.data ? history.data.pages.flat() : initial;
  const more = "w-full cursor-pointer py-4 text-center text-13 font-semibold text-brand disabled:opacity-60";

  return (
    <>
      {expanded ? rows.map((r) => <ResultRow key={r.id} result={r} locale={locale} />) : children}
      {!expanded && total > shownCount && (
        <button type="button" onClick={() => setExpanded(true)} className={more}>
          {t("showAll", { count: total })}
        </button>
      )}
      {fetchAll && history.hasNextPage && (
        <button type="button" onClick={() => history.fetchNextPage()} disabled={history.isFetchingNextPage} className={more}>
          {t("showMore")}
        </button>
      )}
    </>
  );
}
