// The 13×13 range matrix (Doop «чарты префлопа»): each cell split into stripes by action share, most aggressive on the
// left; fold is the quiet ground. `simple` paints each hand in its main action only. Cells are toggle buttons:
// click/Enter selects a hand (the side panel shows it); hover also selects on desktop.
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
  selected: Hand;
  onSelect: (h: Hand) => void;
  /** Accessible name of a cell: «AJs: Олл-ин 35%, Колл 50%, Фолд 15%». */
  label: (h: Hand) => string;
  /** Accessible name of the whole matrix (the chart title). */
  title: string;
};

export function RangeMatrix({ chart, opp, simple, selected, onSelect, label, title }: Props) {
  return (
    <div role="group" aria-label={title} className="grid grid-cols-13 gap-[1.5px] rounded-xl bg-ground p-0.5 md:gap-0.5">
      {HANDS.map((h) => {
        const mix = mixOf(chart, h, opp);
        const shown: Mix = simple ? { [mainAction(mix)]: 100 } : mix;
        const folds = (shown.fold ?? 0) === 100;
        return (
          <button
            key={h}
            type="button"
            aria-pressed={h === selected}
            aria-label={label(h)}
            onClick={() => onSelect(h)}
            onMouseEnter={() => onSelect(h)}
            className={cn(
              "relative flex aspect-square overflow-hidden rounded-[3px] bg-act-fold md:rounded",
              h === selected && "z-10 outline-2 -outline-offset-1 outline-ink",
              FOCUS_RING,
            )}
          >
            {ACTIONS.filter((a) => a !== "fold" && (shown[a] ?? 0) > 0).map((a) => (
              <i key={a} className={cn("block h-full", ACT_BG[a])} style={{ width: `${shown[a]}%` }} />
            ))}
            <b
              aria-hidden
              className={cn(
                "absolute top-px left-0.5 text-[7.5px] font-semibold tracking-[-0.02em] md:top-1 md:left-1.5 md:text-[11.5px]",
                folds ? "font-medium text-muted-foreground" : "text-ink [text-shadow:0_1px_2px_rgb(0_0_0/.45)]",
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
