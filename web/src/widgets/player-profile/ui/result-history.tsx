"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { PlayerResult } from "@/types/api";
import { ResultRow, usePlayerResults } from "@/entities/player";

type ResultHistoryProps = {
  slug: string;
  online: boolean;
  /** The results the profile holds (last 2 years). */
  initial: PlayerResult[];
  /** All-time count. */
  total: number;
  /** How many rows `children` render. */
  shownCount: number;
  /** The server-rendered first rows. */
  children: ReactNode;
};

const MORE = "w-full cursor-pointer py-4 text-center text-13 font-semibold text-brand disabled:opacity-60";

/**
 * Result rows: `children` until «Show all (N)», then the rest of `initial` and, when the profile does not hold
 * the whole history, the API's pages.
 */
export const ResultHistory = ({ slug, online, initial, total, shownCount, children }: ResultHistoryProps) => {
  const t = useTranslations("players");
  const locale = useLocale();
  const [expanded, setExpanded] = useState(false);
  const fetchAll = expanded && total > initial.length;
  const history = usePlayerResults(slug, online, fetchAll);
  const rows = fetchAll && history.data ? history.data.pages.flat() : initial;

  return (
    <>
      {expanded ? rows.map((r) => <ResultRow key={r.id} result={r} locale={locale} />) : children}
      {!expanded && total > shownCount && (
        <button type="button" onClick={() => setExpanded(true)} className={MORE}>
          {t("showAll", { count: total })}
        </button>
      )}
      {fetchAll && history.hasNextPage && (
        <button type="button" onClick={() => history.fetchNextPage()} disabled={history.isFetchingNextPage} className={MORE}>
          {t("showMore")}
        </button>
      )}
    </>
  );
};
