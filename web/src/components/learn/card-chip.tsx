// Doop CardChip (ckbo17tc3a): an inline card in running text, «A♥». RichText renders {Ah} with it.
import type { CardCode } from "@/content/learn/types";
import { isRed, parseCardCode, SUIT_GLYPH } from "@/lib/learn/cards";
import { cn } from "@/lib/utils";
import { useCardLabel } from "./playing-card";

export function CardChip({ code }: { code: CardCode }) {
  const label = useCardLabel()(code);
  const c = parseCardCode(code);
  if (c.down)
    // a face-down card (stud hole cards in a grid): a chip-sized card back
    return (
      <span
        role="img"
        aria-label={label}
        className={cn(
          "inline-block h-[22px] w-[26px] rounded-[5px] align-[1px]",
          "bg-[repeating-linear-gradient(45deg,var(--card-back-a)_0_4px,var(--card-back-b)_4px_8px)]",
          "shadow-[inset_0_0_0_2px_var(--card-face),0_1px_3px_rgb(0_0_0/0.3)]",
        )}
      />
    );
  return (
    <span
      role="img"
      aria-label={label}
      className={cn(
        "inline-flex h-[22px] items-center gap-px rounded-[5px] bg-(--card-face) px-1.5 align-[1px] font-sans text-13 leading-none font-bold whitespace-nowrap",
        "shadow-[0_1px_3px_rgb(0_0_0/0.3)]",
        isRed(c.suit) ? "text-(--card-red)" : "text-(--card-ink)",
      )}
    >
      <span aria-hidden>{c.rank}</span>
      <span aria-hidden>{SUIT_GLYPH[c.suit]}</span>
    </span>
  );
}
