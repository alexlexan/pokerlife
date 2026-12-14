// Doop DeckCell (c33dmzh6oy): the card picker. DeckGrid — desktop 13×4; DeckSheet — mobile bottom sheet, suit tabs
// then ranks. used = already on the table (disabled). No «picked» state: focus always lands on an empty slot.
"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useCardLabel } from "@/components/learn/playing-card";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { isRed, parseCardCode, SUIT_GLYPH, type SuitName } from "@/lib/learn/cards";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

const RANKS = "AKQJT98765432".split("");
const SUITS = ["s", "h", "d", "c"] as const;
type Suit = (typeof SUITS)[number];
const SUIT_NAME: Record<Suit, SuitName> = { s: "spades", h: "hearts", d: "diamonds", c: "clubs" };

type CellProps = { code: string; label: string; used: boolean; onPick: (code: string) => void };

const Cell = ({ code, label, used, onPick }: CellProps) => {
  const c = parseCardCode(code);
  return (
    <button
      type="button"
      disabled={used}
      onClick={() => onPick(code)}
      aria-label={label}
      className={cn(
        "flex h-[46px] w-full flex-col items-center justify-center gap-px rounded-[7px] border font-display leading-none font-bold",
        FOCUS_RING,
        used
          ? "cursor-default border-line bg-surface-2 text-muted-foreground/70"
          : cn("cursor-pointer border-transparent bg-(--card-face)", isRed(c.suit) ? "text-(--card-red)" : "text-(--card-ink)"),
      )}
    >
      <span aria-hidden className="text-[15px] tracking-[-0.03em]">{c.rank}</span>
      <span aria-hidden className="text-13">{SUIT_GLYPH[c.suit]}</span>
    </button>
  );
};

export type DeckGridProps = {
  used: Set<string>;
  onPick: (code: string) => void;
  className?: string;
};

/** Desktop: the whole deck, ♠ ♥ ♦ ♣ rows, A..2 columns. */
export const DeckGrid = ({ used, onPick, className }: DeckGridProps) => {
  const label = useCardLabel();
  return (
    <div className={cn("grid grid-cols-13 gap-1.5", className)}>
      {SUITS.flatMap((s) => RANKS.map((r) => r + s)).map((code) => (
        <Cell key={code} code={code} label={label(code)} used={used.has(code)} onPick={onPick} />
      ))}
    </div>
  );
};

export type DeckSheetProps = {
  open: boolean;
  /** «Карта 1 из 2 для игрока 9» / «Карта борда 4». */
  title: string;
  used: Set<string>;
  onPick: (code: string) => void;
  onClose: () => void;
};

type SheetBodyProps = Omit<DeckSheetProps, "open">;

/** Mounted only while the sheet is open, so the suit tab starts at ♠ every time. */
const SheetBody = ({ title, used, onPick, onClose }: SheetBodyProps) => {
  const t = useTranslations("learn.tools.equity");
  const label = useCardLabel();
  const [suit, setSuit] = useState<Suit>("s");
  return (
    <>
      <span aria-hidden className="mx-auto h-1 w-10 rounded-full bg-ink/20" />
      <div className="mt-2 flex items-center justify-between gap-3">
        <SheetTitle className="text-[15px] font-bold">{title}</SheetTitle>
        <button type="button" onClick={onClose} className={cn("h-9 cursor-pointer rounded px-2 text-13 text-muted-foreground", FOCUS_RING)}>
          {t("done")}
        </button>
      </div>
      <SegmentedTabs
        className="mt-2"
        value={suit}
        onChange={setSuit}
        items={SUITS.map((s) => ({ value: s, label: `${SUIT_GLYPH[SUIT_NAME[s]]} ${t(`suits.${s}`)}` }))}
      />
      <div className="mt-3 grid grid-cols-7 gap-1.5">
        {RANKS.map((r) => r + suit).map((code) => (
          <Cell key={code} code={code} label={label(code)} used={used.has(code)} onPick={onPick} />
        ))}
      </div>
    </>
  );
};

/** Mobile: a bottom sheet — a suit tab, then the 13 ranks of that suit. */
export const DeckSheet = ({ open, ...body }: DeckSheetProps) => (
  <Sheet open={open} onOpenChange={(o) => !o && body.onClose()}>
    <SheetContent side="bottom" showCloseButton={false} className="gap-0 rounded-t-[20px] px-4 pt-2.5 pb-6">
      <SheetBody {...body} />
    </SheetContent>
  </Sheet>
);
