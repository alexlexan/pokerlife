// The 13×13 range matrix (Doop «чарты префлопа»): each cell split into stripes by action share, most aggressive on the
// left; fold is the quiet ground. `simple` paints each hand in its main action only. Cells are toggle buttons:
// click/Enter/tap pins a hand; a mouse hover only previews it (`onHover`, null when the pointer leaves the matrix).
"use client";
import { HANDS, type Hand } from "@/lib/learn/ranges/hands";
import { ACTIONS, mainAction, mixOf, type Action, type Chart, type Mix, type Opponent } from "@/lib/learn/ranges/model";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

export const ACT_BG: Record<Action, string> = {
  allin: "bg-act-allin",
  raise: "bg-act-raise",
  call: "bg-act-call",
  limp: "bg-act-call/60",
  fold: "bg-act-fold",
};

type Props = {
  chart: Chart;
  opp: Opponent;
  simple: boolean;
  pinned: Hand;
  hovered: Hand | null;
  onPin: (h: Hand) => void;
  onHover: (h: Hand | null) => void;
  /** Accessible name of a cell: «AJs: Олл-ин 35%, Колл 50%, Фолд 15%». */
  label: (h: Hand) => string;
  /** Accessible name of the whole matrix (the chart title). */
  title: string;
};

export function RangeMatrix({ chart, opp, simple, pinned, hovered, onPin, onHover, label, title }: Props) {
  return (
    <div
      role="group"
      aria-label={title}
      onPointerLeave={(e) => e.pointerType === "mouse" && onHover(null)}
      className="grid grid-cols-13 gap-[1.5px] rounded-xl bg-ground p-0.5 md:gap-0.5">
      {HANDS.map((h) => {
        const mix = mixOf(chart, h, opp);
        const shown: Mix = simple ? { [mainAction(mix)]: 100 } : mix;
        const folds = (shown.fold ?? 0) === 100;
        return (
          <button
            key={h}
            type="button"
            aria-pressed={h === pinned}
            aria-label={label(h)}
            onClick={() => onPin(h)}
            onPointerEnter={(e) => e.pointerType === "mouse" && onHover(h)}
            className={cn(
              "relative flex aspect-square overflow-hidden rounded-[3px] bg-act-fold md:rounded",
              h === pinned ? "z-10 outline-2 -outline-offset-1 outline-ink" : h === hovered && "z-10 outline-1 -outline-offset-1 outline-ink/50",
              // the outer ring sits above the neighbours and outside the pinned outline
              FOCUS_RING,
              "focus-visible:z-20",
            )}
          >
            {ACTIONS.filter((a) => a !== "fold" && (shown[a] ?? 0) > 0).map((a) => (
              <i key={a} className={cn("block h-full", ACT_BG[a])} style={{ width: `${shown[a]}%` }} />
            ))}
            <b
              aria-hidden
              className={cn(
                "absolute top-px left-0.5 text-[7.5px] font-semibold tracking-[-0.02em] md:top-1 md:left-1.5 md:text-[11.5px]",
                folds ? "font-medium text-muted-foreground" : "text-white [text-shadow:0_1px_2px_rgb(0_0_0/.35)] dark:text-ink dark:[text-shadow:0_1px_2px_rgb(0_0_0/.45)]",
              )}
            >
              {h}
            </b>
          </button>
        );
      })}
    </div>
  );
}
