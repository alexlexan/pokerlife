// Desktop 9-max table for the equity calculator (Doop «калькулятор эквити» desktop frames). PokerTable (6 seats,
// learn pages) is not reused. Omaha hands are fanned; an empty Omaha seat is one dashed «+ 4 карты» plate.
"use client";
import { useTranslations } from "next-intl";
import { PlayingCard, useCardLabel } from "@/components/learn/playing-card";
import type { EquityResult } from "@/lib/learn/tools/equity";
import type { EquityState, Slot } from "@/lib/learn/tools/equity-state";
import { usePct } from "@/lib/learn/tools/format";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

/** Seat centres in % of the 600×540 box (from the mockup), seat 1 at the bottom, then clockwise. */
const POS = [[50, 88.5], [23.3, 82.4], [10.7, 49.1], [18.3, 18.1], [39.3, 9.6], [60.7, 9.6], [81.7, 18.1], [89.3, 49.1], [76.7, 82.4]];
/** An empty card slot, the size of PlayingCard sm. */
const GHOST = "grid h-[58px] w-[42px] place-items-center rounded-[7px] border-[1.5px] border-dashed text-base";

export type EquityTableProps = {
  state: EquityState;
  result: EquityResult | null;
  /** Seat index → row index in result.rows (complete hands only). */
  rowOfSeat: Map<number, number>;
  /** The favourite's seat. */
  lead: number | null;
  onSlot: (slot: Slot, filled: boolean) => void;
};

export const EquityTable = ({ state, result, rowOfSeat, lead, onSlot }: EquityTableProps) => {
  const t = useTranslations("learn.tools.equity");
  const cardLabel = useCardLabel();
  const pct = usePct();
  const omaha = state.game !== "nlh";
  const isFocus = (s: Slot) => state.focus?.seat === s.seat && state.focus.i === s.i;
  return (
    <div className="relative mx-auto aspect-10/9 w-full max-w-[600px]">
      <div
        aria-hidden
        className={cn(
          "absolute top-[14.8%] left-[10.8%] h-[68.5%] w-[78.4%] rounded-full",
          "bg-[radial-gradient(ellipse_at_50%_40%,var(--felt-calc-hi),var(--felt-calc-lo)_70%)]",
          "shadow-[0_0_0_10px_var(--rail),0_0_0_11px_var(--rail-edge),0_24px_60px_rgb(0_0_0/0.5)]",
        )}
      />
      <div className="absolute top-[49%] left-1/2 flex -translate-1/2 flex-col items-center gap-2">
        <div className="flex gap-[5px]">
          {state.board.map((c, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onSlot({ seat: "board", i }, !!c)}
              aria-label={c ? t("removeCard", { card: cardLabel(c) }) : t("pickBoard", { i: i + 1 })}
              aria-pressed={c ? undefined : isFocus({ seat: "board", i })}
              className={cn("block cursor-pointer rounded-[7px]", FOCUS_RING)}
            >
              {c ? (
                <PlayingCard code={c} size="sm" />
              ) : (
                <span className={cn(GHOST, isFocus({ seat: "board", i }) ? "border-brand text-brand" : "border-white/55 text-white/75")}>+</span>
              )}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-semibold tracking-[0.14em] whitespace-nowrap text-white/75 uppercase">{t("boardHint")}</span>
      </div>
      {state.seats.map((cards, seat) => {
        const at = rowOfSeat.get(seat);
        const row = at === undefined ? undefined : result?.rows[at];
        const empty = cards.every((c) => !c);
        return (
          <div
            key={seat}
            className="absolute flex -translate-1/2 flex-col items-center gap-1.5"
            style={{ left: `${POS[seat][0]}%`, top: `${POS[seat][1]}%` }}
          >
            {omaha && empty ? (
              <button
                type="button"
                onClick={() => onSlot({ seat, i: 0 }, false)}
                aria-label={t("pickFor", { i: 1, n: cards.length, seat: seat + 1 })}
                aria-pressed={isFocus({ seat, i: 0 })}
                className={cn(
                  GHOST,
                  "w-24 cursor-pointer bg-surface text-xs font-semibold",
                  isFocus({ seat, i: 0 }) ? "border-brand text-brand-text" : "border-ink/30 text-muted-foreground",
                  FOCUS_RING,
                )}
              >
                {t("addCards", { n: cards.length })}
              </button>
            ) : (
              <div className={cn("flex", !omaha && "gap-[3px]")}>
                {cards.map((c, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onSlot({ seat, i }, !!c)}
                    aria-label={c ? t("removeCard", { card: cardLabel(c) }) : t("pickFor", { i: i + 1, n: cards.length, seat: seat + 1 })}
                    aria-pressed={c ? undefined : isFocus({ seat, i })}
                    className={cn("relative block cursor-pointer rounded-[7px]", omaha && i > 0 && "-ml-[21px]", FOCUS_RING)}
                  >
                    {c ? (
                      <PlayingCard code={c} size="sm" />
                    ) : (
                      <span
                        className={cn(
                          GHOST,
                          "bg-surface",
                          isFocus({ seat, i }) ? "border-brand text-brand-text" : "border-ink/30 text-muted-foreground",
                        )}
                      >
                        +
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
            <span
              className={cn(
                "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap tabular-nums",
                lead === seat ? "border-brand-solid bg-brand-solid text-brand-foreground" : "border-line bg-surface-2",
                empty && "border-dashed",
              )}
            >
              <i className={cn("font-medium not-italic", lead !== seat && "opacity-75")}>{seat + 1}</i>
              {empty ? t("addSeat") : row ? pct(row.equity) : "—"}
            </span>
          </div>
        );
      })}
    </div>
  );
};
