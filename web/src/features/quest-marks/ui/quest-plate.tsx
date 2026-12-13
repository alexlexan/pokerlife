"use client";
// «✓ Засчитано в «Читатель» · 12 / 20» (+ «+10 очков» when a tier paid) — one small line once the server counted this
// page's mark, so only for users who took the quest; «Лимит на сегодня — завтра можно продолжить» when it answered `capped`.
// Nothing for any other answer. The live region is always mounted (empty), so screen readers announce what appears in
// it; the catalog (quest titles) is fetched only when a «counted» line is to be shown — not for guests or untaken quests.
import { useSyncExternalStore } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useAchievements } from "@/entities/achievement";
import { Coin } from "@/entities/points";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { QuestTarget } from "../lib/targets";
import { resultFor, resultsVersion, subscribeResults } from "../model/store";

export type QuestPlateProps = { targets: QuestTarget[]; className?: string };

const PLATE = "inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold";

export const QuestPlate = ({ targets, className }: QuestPlateProps) => {
  const t = useTranslations("quests");
  const en = useLocale() === "en";
  const format = useFormatter();
  useSyncExternalStore(subscribeResults, resultsVersion, () => 0);
  const results = targets.flatMap((x) => {
    const r = resultFor(x.key, x.ref);
    return r && (r.status === "counted" || r.status === "capped") ? [r] : [];
  });
  const { data: catalog } = useAchievements(results.some((r) => r.status === "counted"));
  // a counted line needs the quest's title: it waits for the catalog
  const shown = results.filter((r) => r.status === "capped" || catalog);
  return (
    <div role="status">
      {shown.length > 0 && (
        <div className={cn("flex flex-col items-start gap-1.5", className)}>
          {shown.map((r) => {
            if (r.status === "capped") {
              return (
                <p key={r.key} className={cn(PLATE, "border-ink/12 bg-surface-2 text-muted-foreground")}>
                  {t("plateCapped")}
                </p>
              );
            }
            const a = catalog?.items.find((i) => i.key === r.key);
            const title = (a && (en ? a.titleEn : a.title)) ?? r.key;
            return (
              <p key={r.key} className={cn(PLATE, "border-brand/30 bg-brand/8 text-brand-text")}>
                <span aria-hidden>✓</span>
                <span className="min-w-0 truncate">
                  {t("plate", { title, value: formatNumber(format, Math.min(r.progress, r.target)), target: formatNumber(format, r.target) })}
                </span>
                {r.points > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
                    <span aria-hidden>·</span>
                    <Coin className="size-3.5" />
                    {t("platePoints", { points: r.points })}
                  </span>
                )}
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
};
