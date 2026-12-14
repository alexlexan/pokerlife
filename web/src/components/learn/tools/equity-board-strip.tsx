// Mobile board of the equity calculator (Doop «калькулятор эквити» mobile): five slots on a felt strip. An empty slot
// focuses (the page opens the deck sheet), a filled one removes its card.
"use client";
import { useTranslations } from "next-intl";
import { PlayingCard, useCardLabel } from "@/components/learn/playing-card";
import type { Slot } from "@/lib/learn/tools/equity-state";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

export type EquityBoardStripProps = {
  board: (string | null)[];
  focus: Slot | null;
  onSlot: (slot: Slot, filled: boolean) => void;
  className?: string;
};

export const EquityBoardStrip = ({ board, focus, onSlot, className }: EquityBoardStripProps) => {
  const t = useTranslations("learn.tools.equity");
  const cardLabel = useCardLabel();
  return (
    <div
      className={cn(
        "rounded-2xl border-4 border-(--rail) bg-[radial-gradient(ellipse_at_50%_30%,var(--felt-calc-hi),var(--felt-calc-lo)_80%)] px-3 pt-2.5 pb-3",
        className,
      )}
    >
      <span className="text-[11px] font-semibold tracking-[0.14em] text-white/75 uppercase">{t("board")}</span>
      <div className="mt-2 flex justify-center gap-1.5">
        {board.map((c, i) => {
          const active = focus?.seat === "board" && focus.i === i;
          return (
            <button
              key={i}
              type="button"
              onClick={() => onSlot({ seat: "board", i }, !!c)}
              aria-label={c ? t("removeCard", { card: cardLabel(c) }) : t("pickBoard", { i: i + 1 })}
              aria-pressed={c ? undefined : active}
              className={cn("block cursor-pointer rounded-[7px]", FOCUS_RING)}
            >
              {c ? (
                <PlayingCard code={c} size="sm" />
              ) : (
                <span
                  className={cn(
                    "grid h-[58px] w-[42px] place-items-center rounded-[7px] border-[1.5px] border-dashed text-base",
                    active ? "border-brand text-brand" : "border-white/55 text-white/75",
                  )}
                >
                  +
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-center text-[11px] text-white/70">{t("boardHint")}</p>
    </div>
  );
};
