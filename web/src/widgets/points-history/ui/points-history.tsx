"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Tile } from "@/components/ui/tile";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useNow } from "@/shared/lib";
import { usePointsHistory } from "../api/use-points-history";
import { entryText } from "../lib/entry-text";

type PointsHistoryProps = { className?: string };

export const PointsHistory = ({ className }: PointsHistoryProps) => {
  const t = useTranslations("me.history");
  const format = useFormatter();
  const locale = useLocale();
  const now = useNow();
  const q = usePointsHistory();
  const entries = q.data?.pages.flatMap((p) => p.entries) ?? [];

  return (
    <Tile className={cn("p-6", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold">{t("title")}</h2>
        {q.hasNextPage && (
          <button type="button" onClick={() => q.fetchNextPage()} disabled={q.isFetchingNextPage} className="cursor-pointer text-sm font-semibold text-brand disabled:opacity-60">
            {t("more")}
          </button>
        )}
      </div>
      {entries.length === 0 && !q.isPending && <p className="mt-4 text-sm text-muted-foreground">{t("empty")}</p>}
      {q.isPending && (
        <div className="mt-4 flex flex-col gap-3" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-11 animate-pulse rounded-xl bg-surface-2" />
          ))}
        </div>
      )}
      <ul className="mt-2">
        {entries.map((e) => {
          const text = entryText(e, locale);
          const sub = text.sub === null ? null : typeof text.sub === "string" ? text.sub : t(text.sub[0]);
          const when = now ? format.relativeTime(new Date(e.createdAt), now) : "";
          return (
            <li key={e.id} className="flex items-center gap-3 border-b border-line py-3.5 last:border-0">
              <span className={cn("size-2 shrink-0 rounded-full", e.delta > 0 ? "bg-brand" : "bg-muted-foreground/60")} aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="truncate text-15 font-semibold">{t(text.title[0], text.title[1])}</div>
                <div className="truncate text-xs text-muted-foreground">{sub ? (when ? `${sub} · ${when}` : sub) : when}</div>
              </div>
              <span className={cn("shrink-0 font-display text-lg font-bold", e.delta > 0 ? "text-brand" : "text-muted-foreground")}>
                {e.delta > 0 ? "+" : "−"}
                {formatNumber(format, Math.abs(e.delta))}
              </span>
            </li>
          );
        })}
      </ul>
    </Tile>
  );
};
