// Doop PlayingCard (czu306yxvv): rank + suit on a cream face, red for hearts/diamonds; "xx" = the PokerLife back.
// sm — board/hole cards on a table, md — hand rankings, lg — hero. dim greys a card outside the best hand, win lifts it.
import { useTranslations } from "next-intl";
import type { CardCode, CardState } from "@/content/learn/types";
import { isRed, parseCardCode, SUIT_GLYPH } from "@/lib/learn/cards";
import { cn } from "@/lib/utils";

const SIZE = {
  sm: { box: "h-[58px] w-[42px] rounded-[7px]", r: "left-[5px] top-1 text-[15px]", s: "left-1.5 top-[21px] text-xs", big: "right-1 bottom-0.5 text-[22px]" },
  md: { box: "h-[90px] w-16 rounded-[9px]", r: "left-[7px] top-[5px] text-xl", s: "left-2 top-7 text-[15px]", big: "right-1.5 bottom-0.5 text-4xl" },
  lg: { box: "h-[134px] w-24 rounded-xl", r: "left-2.5 top-2 text-[30px]", s: "left-[11px] top-[42px] text-[22px]", big: "right-2 bottom-1 text-[56px]" },
} as const;

const SHADOW = "shadow-[inset_0_1px_0_rgb(255_255_255/0.6),0_6px_16px_rgb(0_0_0/0.35)]";

/** Accessible name of a card: «туз червей» / «ace of hearts». */
export function useCardLabel() {
  const t = useTranslations("learn.cards");
  return (code: CardCode) => {
    const c = parseCardCode(code);
    return c.down ? t("down") : t("label", { rank: t(`ranks.${code[0]}`), suit: t(`suits.${c.suit}`) });
  };
}

export function PlayingCard({
  code,
  size = "md",
  state = "normal",
  className,
}: {
  code: CardCode;
  size?: "sm" | "md" | "lg";
  state?: CardState;
  className?: string;
}) {
  const label = useCardLabel()(code);
  const c = parseCardCode(code);
  const z = SIZE[size];

  if (c.down) {
    return (
      <span
        role="img"
        aria-label={label}
        className={cn(
          "relative inline-grid flex-none place-items-center overflow-hidden text-brand",
          "bg-[repeating-linear-gradient(45deg,var(--card-back-a)_0_6px,var(--card-back-b)_6px_12px)]",
          "shadow-[inset_0_0_0_3px_var(--card-face),0_6px_16px_rgb(0_0_0/0.35)]",
          z.box,
          className,
        )}
      >
        <svg viewBox="0 0 24 24" width="40%" aria-hidden>
          <path d="M12 2C9 6 4 8.5 4 13a4 4 0 0 0 7 2.6L10 20h4l-1-4.4A4 4 0 0 0 20 13c0-4.5-5-7-8-11z" fill="currentColor" />
        </svg>
      </span>
    );
  }

  const red = isRed(c.suit);
  const glyph = SUIT_GLYPH[c.suit];
  return (
    <span
      role="img"
      aria-label={label}
      className={cn(
        "relative inline-flex flex-none overflow-hidden font-display leading-none font-bold tracking-[-0.04em] transition-transform",
        z.box,
        state === "dim"
          ? cn("bg-(--card-dim) shadow-[0_4px_10px_rgb(0_0_0/0.3)]", red ? "text-(--card-dim-red)" : "text-(--card-dim-ink)")
          : cn("bg-(--card-face)", red ? "text-(--card-red)" : "text-(--card-ink)", state === "win" ? "" : SHADOW),
        state === "win" &&
          "-translate-y-1.5 shadow-[0_0_0_2px_var(--accent-brand),0_10px_24px_color-mix(in_srgb,var(--accent-brand)_40%,transparent)]",
        className,
      )}
    >
      <span aria-hidden className={cn("absolute", z.r)}>{c.rank}</span>
      <span aria-hidden className={cn("absolute", z.s)}>{glyph}</span>
      <span aria-hidden className={cn("absolute", z.big)}>{glyph}</span>
    </span>
  );
}
