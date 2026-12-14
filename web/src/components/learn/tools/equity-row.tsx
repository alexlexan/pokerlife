// Doop EquityRow (cx819e2jjs): seat, cards, «Победа · Ничья», equity with a bar. lead = favourite; an empty seat is
// dashed («+ Добавить руку»). Slots are buttons: an empty one focuses, a filled one removes the card.
"use client";
import { useTranslations } from "next-intl";
import { CardChip } from "@/components/learn/card-chip";
import type { EquityRow as Row } from "@/lib/learn/tools/equity";
import type { Slot } from "@/lib/learn/tools/equity-state";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

export const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export type EquityRowProps = {
  seat: number;
  cards: (string | null)[];
  row?: Row;
  lead?: boolean;
  /** Overrides the win/tie line: «нужно ещё N карт», «Выиграл: флеш». */
  meta?: string;
  focus: Slot | null;
  onSlot: (slot: Slot, filled: boolean) => void;
  /** Mobile: «+ Рука» instead of «+ Добавить руку». */
  compact?: boolean;
};

export const EquityRow = ({ seat, cards, row, lead, meta, focus, onSlot, compact }: EquityRowProps) => {
  const t = useTranslations("learn.tools.equity");
  const empty = cards.every((c) => !c);
  const line = meta ?? (row ? [t("win", { p: pct(row.win) }), t("tie", { p: pct(row.tie) })].join(" · ") : "");
  return (
    <div
      className={cn(
        "relative flex h-[60px] items-center gap-3 overflow-hidden rounded-xl border pr-4 pl-2.5",
        empty ? "border-dashed border-line" : lead ? "border-brand/60 bg-surface" : "border-line bg-surface",
      )}
    >
      {row && !empty && (
        <span
          aria-hidden
          className={cn("absolute inset-y-0 left-0 border-r", lead ? "border-brand/55 bg-brand/20" : "border-ink/14 bg-ink/6")}
          style={{ width: `max(1%, ${pct(row.equity)})` }}
        />
      )}
      <span
        className={cn(
          "relative grid size-6 flex-none place-items-center rounded-full text-[11.5px] font-bold",
          lead ? "bg-brand text-brand-foreground" : "bg-surface-2 text-muted-foreground",
        )}
      >
        {seat + 1}
      </span>
      <span className="relative flex flex-none gap-[3px]">
        {cards.map((c, i) => {
          const active = focus?.seat === seat && focus.i === i;
          return (
            <button
              key={i}
              type="button"
              onClick={() => onSlot({ seat, i }, !!c)}
              aria-label={c ? t("removeCard") : t("add")}
              className={cn(
                "block cursor-pointer rounded-[5px]",
                FOCUS_RING,
                !c && "h-[34px] w-[22px] border-[1.5px] border-dashed",
                !c && (active ? "border-brand" : "border-ink/28"),
              )}
            >
              {c && <CardChip code={c} />}
            </button>
          );
        })}
      </span>
      <span className="relative flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn("truncate text-sm font-semibold", empty && "font-medium text-muted-foreground")}>
          {empty ? `+ ${compact ? t("addShort") : t("add")}` : t("seat", { n: seat + 1 })}
        </span>
        {!empty && line && (
          <span className="truncate text-[11.5px] text-muted-foreground tabular-nums">{line}</span>
        )}
      </span>
      {row && !empty && (
        <b className={cn("relative min-w-16 text-right font-display text-xl tracking-[-0.02em] tabular-nums", lead && "text-brand-text")}>
          {pct(row.equity)}
        </b>
      )}
    </div>
  );
};
