// The equity screen's «Шансы» column: mode caption (live region), Omaha rule, hints and the EquityRow list — every
// occupied seat plus the first empty one. On a 5-card board each row names its hand: the winner(s) «Победа: флеш».
"use client";
import { useLocale, useTranslations } from "next-intl";
import type { EquityResult } from "@/lib/learn/tools/equity";
import type { CalcInput, EquityState, Slot } from "@/lib/learn/tools/equity-state";
import { indexOf } from "@/lib/learn/tools/deck";
import { CATEGORY_KEYS, categoryOf, handValue } from "@/lib/learn/tools/eval";
import { cn } from "@/lib/utils";
import { EquityRow } from "./equity-row";

export type EquityOddsProps = {
  state: EquityState;
  input: CalcInput;
  /** The current input's result only (null while there is nothing to show). */
  result: EquityResult | null;
  /** The current input's job is still running: numbers dimmed, «считаем…». */
  running: boolean;
  rowOfSeat: Map<number, number>;
  lead: number | null;
  onSlot: (slot: Slot, filled: boolean) => void;
  className?: string;
};

export const EquityOdds = ({ state, input, result, running, rowOfSeat, lead, onSlot, className }: EquityOddsProps) => {
  const t = useTranslations("learn.tools.equity");
  const tHand = useTranslations("learn.hand");
  const locale = useLocale();
  const firstEmpty = state.seats.findIndex((row) => row.every((c) => !c));
  const seats = state.seats.map((_, n) => n).filter((n) => state.seats[n].some(Boolean) || n === firstEmpty);
  const river = input.board.length === 5;

  const metaOf = (seat: number): string | undefined => {
    if (input.missing[seat]) return t("needCards", { n: input.missing[seat] });
    const at = rowOfSeat.get(seat);
    if (!river || !result || at === undefined) return undefined;
    const value = handValue(state.game, input.hands[at].cards.map(indexOf), input.board.map(indexOf));
    const hand = tHand(CATEGORY_KEYS[categoryOf(value)]);
    return result.rows[at].equity > 0 ? t("won", { hand: hand.toLocaleLowerCase(locale) }) : hand;
  };

  const caption = result
    ? result.mode === "exact"
      ? t("exact", { n: result.samples })
      : t("sim", { n: Math.round(result.samples / 1000) })
    : "";
  const busy = running && !!result;

  return (
    <section aria-labelledby="equity-odds" aria-busy={running} className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="equity-odds" className="font-display text-xl tracking-[-0.02em] md:text-2xl">
          {t("odds")}
        </h2>
        <span aria-hidden className="text-xs text-muted-foreground tabular-nums">
          {busy ? `${caption} · ${t("calculating")}` : caption}
        </span>
        {/* screen readers hear the caption once the numbers settle */}
        <span aria-live="polite" className="sr-only">
          {running ? "" : caption}
        </span>
      </div>
      {state.game !== "nlh" && (
        <p className="mt-3 rounded-xl border border-line bg-surface-2 px-4 py-2.5 text-13 leading-snug text-muted-foreground">{t("omahaRule")}</p>
      )}
      {input.hint && (
        <p className="mt-3 text-13 text-muted-foreground">{t(input.hint === "need-hands" ? "needHands" : "needFlop")}</p>
      )}
      <ul className={cn("mt-3 flex flex-col gap-2 transition-opacity", busy && "opacity-60")}>
        {seats.map((seat) => {
          const at = rowOfSeat.get(seat);
          const isLead = !!result && lead === seat;
          return (
            <li key={seat}>
              {isLead && <span className="sr-only">{t("favourite")}: </span>}
              <EquityRow
                seat={seat}
                cards={state.seats[seat]}
                row={result && at !== undefined ? result.rows[at] : undefined}
                lead={isLead}
                meta={metaOf(seat)}
                focus={state.focus}
                onSlot={onSlot}
              />
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{t("explain")}</p>
    </section>
  );
};
