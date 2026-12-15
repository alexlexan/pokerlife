// «Весь диапазон» (Doop `ActionTile`): one tile per action of the chart — a coloured bar on the left, the label, the
// share of all 1326 combos and the combo count. Fold is always shown; limp only when the chart has it.
"use client";
import { useLocale, useTranslations } from "next-intl";
import { ACTIONS, type Action, type Chart } from "@/lib/learn/ranges/model";
import { cn } from "@/lib/utils";
import { ACT_BG } from "./range-matrix";

/** The action's name; a raise in an open spot is «Рейз 2» (or the chart's own size), not «3-бет». */
export const actionLabel = (t: (k: string, v?: Record<string, number>) => string, a: Action, chart: Chart) =>
  a === "raise" && chart.situation === "open" ? t("actions.raiseOpen", { n: chart.raiseTo ?? 2 }) : t(`actions.${a}`);

/** `tot` — combos per action (`totals(chart, opp, simple)`, computed once by the view). */
export function ActionTiles({ chart, tot }: { chart: Chart; tot: Record<Action, number> }) {
  const t = useTranslations("learn.tools.ranges");
  const pct = new Intl.NumberFormat(useLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const shown = ACTIONS.filter((a) => a === "fold" || tot[a] > 0);
  return (
    <div className="grid grid-cols-2 gap-2">
      {shown.map((a) => (
        <div key={a} className="relative overflow-hidden rounded-xl bg-surface-2 px-3.5 pt-3.5 pb-3">
          <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", a === "fold" ? "bg-muted-foreground" : ACT_BG[a])} />
          <div className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">{actionLabel(t, a, chart)}</div>
          <div className="mt-1.5 font-display text-2xl tracking-[-0.03em] tabular-nums">{pct.format((tot[a] / 1326) * 100)}%</div>
          <div className="mt-0.5 text-xs text-muted-foreground">{t("combos", { n: Math.round(tot[a]) })}</div>
        </div>
      ))}
    </div>
  );
}
