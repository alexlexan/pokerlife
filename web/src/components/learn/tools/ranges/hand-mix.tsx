// The selected hand: two cards, its kind and combos, a «mixed» badge, the stacked share bar, one row per action it
// takes and a plain-words line («чаще 3-бет…» or «Всегда колл.»).
"use client";
import { useTranslations } from "next-intl";
import { PlayingCard } from "@/components/learn/playing-card";
import { combos, type Hand } from "@/lib/learn/ranges/hands";
import { ACTIONS, mainAction, mixOf, type Action, type Chart, type Opponent } from "@/lib/learn/ranges/model";
import { cn } from "@/lib/utils";
import { actionLabel } from "./action-tiles";
import { ACT_BG } from "./range-matrix";

export function HandMix({ chart, opp, hand, className }: { chart: Chart; opp: Opponent; hand: Hand; className?: string }) {
  const t = useTranslations("learn.tools.ranges");
  const mix = mixOf(chart, hand, opp);
  const parts = ACTIONS.filter((a) => (mix[a] ?? 0) > 0);
  const kind = hand.length === 2 ? "pair" : hand[2] === "s" ? "suited" : "offsuit";
  const main = actionLabel(t, mainAction(mix), chart).toLowerCase();
  /** Two or more top shares are equal: «чаще» would be wrong, so just name the action to stick to. */
  const even = parts.filter((a) => mix[a] === Math.max(...parts.map((b) => mix[b] ?? 0))).length > 1;
  const fill = (a: Action) => (a === "fold" ? "bg-muted-foreground" : ACT_BG[a]);
  return (
    <div className={cn("rounded-2xl border border-line bg-surface p-4 md:p-[18px]", className)}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex gap-1">
            <PlayingCard code={`${hand[0]}s`} size="sm" />
            <PlayingCard code={`${hand[1]}${kind === "suited" ? "s" : "h"}`} size="sm" />
          </span>
          <div>
            <h3 className="font-display text-lg md:text-xl">{hand}</h3>
            <span className="text-xs text-muted-foreground">
              {t(kind)} · {t("combos", { n: combos(hand) })}
            </span>
          </div>
        </div>
        {parts.length > 1 && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs text-muted-foreground">{t("mixed")}</span>}
      </div>
      <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-surface-2">
        {parts.map((a) => (
          <i key={a} className={cn("block h-full", a === "fold" ? "bg-surface-2" : ACT_BG[a])} style={{ width: `${mix[a]}%` }} />
        ))}
      </div>
      <div className="mt-3">
        {parts.map((a) => (
          <div key={a} className="grid h-[30px] grid-cols-[70px_minmax(0,1fr)_44px] items-center gap-2.5 text-[13.5px]">
            <span>{actionLabel(t, a, chart)}</span>
            <span className="h-2 overflow-hidden rounded-full bg-surface-2">
              <i className={cn("block h-full rounded-full", fill(a))} style={{ width: `${mix[a]}%` }} />
            </span>
            <em className="text-right font-semibold not-italic tabular-nums">{Math.round(mix[a] ?? 0)}%</em>
          </div>
        ))}
      </div>
      <p className="mt-3.5 border-t border-line pt-3.5 text-[13.5px] leading-relaxed text-ink/80">
        {parts.length > 1 ? (
          <>
            <b className="text-ink">{t("simple")}</b> {t(even ? "simpleEven" : "simpleText", { action: main })}
          </>
        ) : (
          t("pure", { action: main })
        )}
      </p>
    </div>
  );
}
