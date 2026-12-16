// Doop PokerTable (cvy2bkeovu) + TableSeat (ckxn88026e): an oval felt with the board, pot and street in the middle
// and up to 6 seats around it. Wide (2:1) from md, compact (taller oval, smaller board and seats) below — CSS only.
// Seats by pos: 1 bottom centre (hero), then clockwise: 2 bottom-left, 3 top-left, 4 top centre, 5 top-right, 6 bottom-right.
// `wide` keeps the 2:1 oval on phones too (the quiz, where the answers must fit under it) and, on short screens
// (globals.css `short`), the compact phone seats at every width, since the table then shrinks; `onSeat` makes seats tappable
// — a pointer shortcut only: the page must offer the same choice as real buttons. `fan` overlaps each seat's hole
// cards (Omaha's four), so the side seats stay as narrow as two cards would. `compact` gives a `wide` table the short-screen
// sizes whatever the window height, the side seats out on the rail and no street label (the quiz, when its table had to
// shrink: otherwise the seats would cover the board).
import { useTranslations } from "next-intl";
import type { CardSpec, Seat } from "@/content/learn/types";
import { specCode, specState } from "@/lib/learn/cards";
import { cn } from "@/lib/utils";
import { PlayingCard } from "./playing-card";

export function PokerTable({
  street,
  pot,
  board,
  board2,
  seats,
  wide,
  fan,
  compact,
  onSeat,
  className,
}: {
  street?: string;
  pot?: string;
  board: CardSpec[];
  board2?: CardSpec[];
  seats: Seat[];
  wide?: boolean;
  fan?: boolean;
  compact?: boolean;
  onSeat?: (pos: Seat["pos"]) => void;
  className?: string;
}) {
  const t = useTranslations("learn.table");
  return (
    <div data-compact={(wide && compact) || undefined} className={cn("relative mt-[62px] mb-[70px] aspect-[1.15/1] w-full md:my-[70px] md:aspect-[2/1]", wide && "aspect-[2/1]", className)}>
      <div
        className={cn(
          "absolute inset-x-[9%] inset-y-[4%] flex flex-col items-center justify-center gap-2 rounded-[46%/50%] md:inset-0 md:gap-3 md:rounded-full",
          wide && "inset-0 gap-1.5 rounded-full",
          "bg-[radial-gradient(90%_80%_at_50%_40%,var(--felt-hi)_0%,var(--felt)_55%,var(--felt-lo)_100%)]",
          "shadow-[0_0_0_7px_var(--rail),0_0_0_9px_var(--rail-edge),0_20px_40px_rgb(0_0_0/0.5),inset_0_0_40px_rgb(0_0_0/0.35)]",
          "md:shadow-[0_0_0_10px_var(--rail),0_0_0_12px_var(--rail-edge),0_30px_60px_rgb(0_0_0/0.5),inset_0_0_60px_rgb(0_0_0/0.35)]",
        )}
      >
        {street && (
          <span
            className={cn(
              "text-[9.5px] font-bold tracking-[0.14em] text-white/70 uppercase md:text-xs-plus md:tracking-[0.18em]",
              // a compact table: the board moves up, clear of the bottom seat's cards
              wide && compact && "hidden",
            )}
          >
            {street}
          </span>
        )}
        <div className={cn("flex min-h-[46px] gap-[3px] [zoom:0.8] md:min-h-[58px] md:gap-1.5 md:[zoom:1]", wide && "short:min-h-[46px] short:gap-[3px] short:[zoom:0.8]")}>
          {board.map((c, i) => (
            <PlayingCard key={i} code={specCode(c)} state={specState(c)} size="sm" />
          ))}
        </div>
        {board2 && board2.length > 0 && (
          <div className="flex min-h-[46px] gap-[3px] [zoom:0.8] md:min-h-[58px] md:gap-1.5 md:[zoom:1]">
            {board2.map((c, i) => (
              <PlayingCard key={i} code={specCode(c)} state={specState(c)} size="sm" />
            ))}
          </div>
        )}
        {pot && (
          <span className="rounded-full bg-black/35 px-2.5 py-1 text-xs-plus text-white/75 md:px-3 md:py-[5px] md:text-xs">
            {t("pot")} <b className="font-bold text-white">{pot}</b>
          </span>
        )}
      </div>
      <div className="pointer-events-none absolute inset-0">
        {seats.map((s) => (
          <TableSeat key={s.pos} seat={s} wide={wide} fan={fan} out={wide && compact} onClick={onSeat && (() => onSeat(s.pos))} />
        ))}
      </div>
    </div>
  );
}

const POS: Record<Seat["pos"], string> = {
  1: "left-1/2 top-full",
  2: "left-[14%] top-[80%] md:left-[13%] md:top-[84%]",
  3: "left-[14%] top-[22%] md:left-[13%] md:top-[16%]",
  4: "left-1/2 top-0",
  5: "left-[86%] top-[22%] md:left-[87%] md:top-[16%]",
  6: "left-[86%] top-[80%] md:left-[87%] md:top-[84%]",
};

/** The md positions, used at every width by a `wide` table. */
const POS_WIDE: Record<Seat["pos"], string> = {
  1: "left-1/2 top-full",
  2: "left-[13%] top-[84%]",
  3: "left-[13%] top-[16%]",
  4: "left-1/2 top-0",
  5: "left-[87%] top-[16%]",
  6: "left-[87%] top-[84%]",
};

/** A compact desktop table: the side seats move out to the rail, clear of the board (a phone has no room beside it). */
const POS_OUT: Partial<Record<Seat["pos"], string>> = {
  2: "md:left-[5%]",
  3: "md:left-[5%]",
  5: "md:left-[95%]",
  6: "md:left-[95%]",
};

const MARKER: Record<NonNullable<Seat["marker"]>, string> = {
  D: "bg-(--card-face) text-(--card-ink)",
  SB: "bg-live text-live-foreground",
  BB: "bg-brand-solid text-brand-foreground",
};

const MARKER_CHIP =
  "absolute grid size-5 place-items-center rounded-full text-[8px] font-extrabold shadow-[0_2px_6px_rgb(0_0_0/0.4)] md:size-[26px] md:text-[10px]";

export function TableSeat({
  seat,
  wide,
  fan,
  out,
  onClick,
}: {
  seat: Seat;
  wide?: boolean;
  fan?: boolean;
  out?: boolean;
  onClick?: () => void;
}) {
  const state = seat.state ?? "normal";
  const inner = seat.pos >= 5;
  // a left seat moved out to the rail: its desktop badge goes to the outer (left) side, off the board
  const outLeft = out && (seat.pos === 2 || seat.pos === 3);
  return (
    // a pointer shortcut (onSeat): keyboard and screen-reader users get the same choice from the page's buttons
    <div
      onClick={onClick}
      className={cn(
        "absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-[3px] text-ink md:gap-1.5",
        wide ? POS_WIDE[seat.pos] : POS[seat.pos],
        out && POS_OUT[seat.pos],
        state === "folded" && "opacity-[0.38]",
        onClick && "pointer-events-auto cursor-pointer rounded-xl transition-transform hover:scale-[1.04] active:scale-[0.98]",
      )}
    >
      <div
        className={cn(
          "flex gap-[3px] [zoom:0.72] md:min-h-[58px] md:[zoom:1]",
          wide && "short:min-h-0 short:[zoom:0.72]",
          // each card covers the right half of the one before: rank and suit stay readable
          fan && "gap-0 [&>*+*]:-ml-4",
        )}
      >
        {seat.cards.map((c, i) => (
          <PlayingCard key={i} code={specCode(c)} state={specState(c)} size="sm" />
        ))}
      </div>
      <div
        className={cn(
          "relative flex flex-col items-center rounded-[9px] border px-2 py-[3px] shadow-[0_6px_16px_rgb(0_0_0/0.35)] md:min-w-[104px] md:rounded-xl md:px-3 md:py-1.5",
          wide && "short:min-w-0 short:rounded-[9px] short:px-2 short:py-[3px]",
          // short desktop: compact box, the side badge (md) needs room so it never sits on the hand name
          wide && seat.marker && (outLeft ? "short:md:pl-4" : "short:md:pr-4"),
          state === "winner"
            ? "border-brand-solid bg-brand-solid text-brand-foreground"
            : "border-line bg-ground/88",
          state === "active" &&
            "border-brand shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent-brand)_28%,transparent),0_6px_16px_rgb(0_0_0/0.35)]",
          // phones: room under the corner badge so it never covers the first or last letter of the name
          seat.marker && (inner ? "max-md:pl-3.5" : "max-md:pr-3.5"),
        )}
      >
        {seat.marker && (
          // phones: a corner badge on the name box's outer edge, above the text (never over a long hand name)
          <span className={cn(MARKER_CHIP, "-top-2 z-10 md:hidden", inner ? "-left-2" : "-right-2", MARKER[seat.marker])}>{seat.marker}</span>
        )}
        <b className={cn("text-xs-plus font-semibold whitespace-nowrap md:text-13", wide && "short:text-xs-plus")}>{seat.name}</b>
        {seat.stack && (
          <span
            className={cn(
              "text-[10px] whitespace-nowrap tabular-nums md:text-xs",
              wide && "short:text-[10px]",
              state === "winner" ? "" : "text-muted-foreground", // full white on the winner's fill: 5.2:1 (at 80% it was 3.7)
            )}
          >
            {seat.stack}
          </span>
        )}
      </div>
      {seat.marker && (
        <span
          className={cn(
            MARKER_CHIP,
            "-right-2.5 bottom-0.5 md:-right-4 md:bottom-1.5",
            outLeft && "right-auto -left-2.5 md:right-auto md:-left-4",
            "max-md:hidden",
            MARKER[seat.marker],
          )}
        >
          {seat.marker}
        </span>
      )}
      {/* a dark chip, so the amber reads on the felt and on the light page alike (≥ 6:1) */}
      {seat.bet && <span className="rounded-full bg-black/80 px-1.5 text-[10.5px] font-bold text-live md:text-xs">{seat.bet}</span>}
    </div>
  );
}
