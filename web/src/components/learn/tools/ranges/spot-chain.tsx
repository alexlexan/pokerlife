// The seat chain above the chart (Doop `SpotStep`): 8 seats UTG…BB. In a «vs open» spot the opener raises 2, the seats
// before the hero fold, the hero's seat is highlighted and the seats after it are still to act. The stack on a seat is
// what is left behind the blinds (SB −0.5, BB −1). A seat is a button when a click on it opens another spot with a
// chart; the hero's and the opener's seats are inert but keep their highlight.
// lg+: seats with › arrows (and a hint on xl); below lg: 8 short chips in a row and a one-line summary.
"use client";
import { useLocale, useTranslations } from "next-intl";
import { POSITIONS, type Position, type Spot } from "@/lib/learn/ranges/model";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

type State = "fold" | "raise" | "hero" | "next";
const stateOf = (spot: Spot, p: Position): State => {
  if (p === spot.hero) return "hero";
  if (p === spot.villain) return "raise";
  return POSITIONS.indexOf(p) < POSITIONS.indexOf(spot.hero) ? "fold" : "next";
};
const stackOf = (spot: Spot, p: Position) => (p === "SB" ? spot.stack - 0.5 : p === "BB" ? spot.stack - 1 : spot.stack);

/** `pick(p)` → the spot a click on seat p opens, or null when there is no chart for it. */
export function SpotChain({ spot, pick, onPick }: { spot: Spot; pick: (p: Position) => Spot | null; onPick: (s: Spot) => void }) {
  const t = useTranslations("learn.tools.ranges.chain");
  const num = new Intl.NumberFormat(useLocale());
  const act = (s: State) => (s === "raise" ? t("raise") : s === "fold" ? t("fold") : s === "hero" ? t("hero") : t("next"));
  const seat = (p: Position, compact: boolean) => {
    const s = stateOf(spot, p);
    const target = pick(p);
    return (
      <button
        key={p}
        type="button"
        disabled={!target || s === "hero" || s === "raise"}
        onClick={() => target && onPick(target)}
        aria-current={s === "hero" || undefined}
        aria-label={compact ? `${p}: ${act(s)}` : undefined}
        className={cn(
          "rounded-xl border border-line bg-surface text-left transition-colors enabled:cursor-pointer enabled:hover:border-brand/45 disabled:cursor-default",
          compact ? "py-[7px] text-center text-[11.5px] font-bold" : "flex min-w-[84px] flex-col gap-[3px] px-3 py-2",
          s === "hero" && "border-brand bg-brand/12",
          s === "raise" && compact && "border-act-raise/45 bg-act-raise/20 text-act-raise",
          s === "next" && "border-dashed opacity-45",
          FOCUS_RING,
        )}
      >
        {compact ? (
          p
        ) : (
          <>
            <span className="flex items-baseline justify-between gap-2">
              <b className="text-13">{p}</b>
              <span className="text-xs-plus text-muted-foreground tabular-nums">{num.format(stackOf(spot, p))}</span>
            </span>
            <span
              className={cn(
                "text-[12.5px]",
                s === "raise" ? "font-semibold text-act-raise" : s === "hero" ? "font-semibold text-brand-text" : "text-muted-foreground",
              )}
            >
              {act(s)}
            </span>
          </>
        )}
      </button>
    );
  };
  return (
    <>
      <div className="hidden items-center gap-2 lg:flex">
        {POSITIONS.map((p, i) => (
          <span key={p} className="flex items-center gap-2">
            {seat(p, false)}
            {i < POSITIONS.length - 1 && (
              <span aria-hidden className="text-sm text-muted-foreground">
                ›
              </span>
            )}
          </span>
        ))}
        <span className="ml-auto max-w-[160px] text-right max-xl:hidden text-13 leading-snug text-muted-foreground">{t("hint")}</span>
      </div>
      <div className="lg:hidden">
        <div className="grid grid-cols-8 gap-1">{POSITIONS.map((p) => seat(p, true))}</div>
        {spot.villain && <p className="mt-2 text-[12.5px] text-muted-foreground">{t("summary", { villain: spot.villain, hero: spot.hero })}</p>}
      </div>
    </>
  );
}
