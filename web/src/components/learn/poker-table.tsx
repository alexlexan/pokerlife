// Doop PokerTable (cvy2bkeovu) + TableSeat (ckxn88026e): an oval felt with the board, pot and street in the middle
// and up to 6 seats around it. Wide (2:1) from md, compact (taller oval, smaller board and seats) below — CSS only.
// Seats by pos: 1 bottom centre (hero), then clockwise: 2 bottom-left, 3 top-left, 4 top centre, 5 top-right, 6 bottom-right.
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
}: {
  street?: string;
  pot?: string;
  board: CardSpec[];
  board2?: CardSpec[];
  seats: Seat[];
}) {
  const t = useTranslations("learn.table");
  return (
    <div className="relative mt-[62px] mb-[70px] aspect-[1.15/1] w-full md:my-[70px] md:aspect-[2/1]">
      <div
        className={cn(
          "absolute inset-x-[9%] inset-y-[4%] flex flex-col items-center justify-center gap-2 rounded-[46%/50%] md:inset-0 md:gap-3 md:rounded-full",
          "bg-[radial-gradient(90%_80%_at_50%_40%,var(--felt-hi)_0%,var(--felt)_55%,var(--felt-lo)_100%)]",
          "shadow-[0_0_0_7px_var(--rail),0_0_0_9px_var(--rail-edge),0_20px_40px_rgb(0_0_0/0.5),inset_0_0_40px_rgb(0_0_0/0.35)]",
          "md:shadow-[0_0_0_10px_var(--rail),0_0_0_12px_var(--rail-edge),0_30px_60px_rgb(0_0_0/0.5),inset_0_0_60px_rgb(0_0_0/0.35)]",
        )}
      >
        {street && (
          <span className="text-[9.5px] font-bold tracking-[0.14em] text-white/70 uppercase md:text-xs-plus md:tracking-[0.18em]">
            {street}
          </span>
        )}
        <div className="flex min-h-[46px] gap-[3px] [zoom:0.8] md:min-h-[58px] md:gap-1.5 md:[zoom:1]">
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
          <TableSeat key={s.pos} seat={s} />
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

const MARKER: Record<NonNullable<Seat["marker"]>, string> = {
  D: "bg-(--card-face) text-(--card-ink)",
  SB: "bg-live text-live-foreground",
  BB: "bg-brand text-brand-foreground",
};

const MARKER_CHIP =
  "absolute grid size-5 place-items-center rounded-full text-[8px] font-extrabold shadow-[0_2px_6px_rgb(0_0_0/0.4)] md:size-[26px] md:text-[10px]";

export function TableSeat({ seat }: { seat: Seat }) {
  const state = seat.state ?? "normal";
  const inner = seat.pos >= 5;
  return (
    <div
      className={cn(
        "absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-[3px] text-ink md:gap-1.5",
        POS[seat.pos],
        state === "folded" && "opacity-[0.38]",
      )}
    >
      <div className="flex gap-[3px] [zoom:0.72] md:min-h-[58px] md:[zoom:1]">
        {seat.cards.map((c, i) => (
          <PlayingCard key={i} code={specCode(c)} state={specState(c)} size="sm" />
        ))}
      </div>
      <div
        className={cn(
          "relative flex flex-col items-center rounded-[9px] border px-2 py-[3px] shadow-[0_6px_16px_rgb(0_0_0/0.35)] md:min-w-[104px] md:rounded-xl md:px-3 md:py-1.5",
          state === "winner"
            ? "border-brand bg-brand text-brand-foreground"
            : "border-line bg-ground/88",
          state === "active" &&
            "border-brand shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent-brand)_28%,transparent),0_6px_16px_rgb(0_0_0/0.35)]",
        )}
      >
        {seat.marker && inner && (
          <span className={cn(MARKER_CHIP, "top-1/2 -left-3 -translate-y-1/2 md:hidden", MARKER[seat.marker])}>{seat.marker}</span>
        )}
        <b className="text-xs-plus font-semibold whitespace-nowrap md:text-13">{seat.name}</b>
        {seat.stack && (
          <span
            className={cn(
              "text-[10px] tabular-nums md:text-xs",
              state === "winner" ? "opacity-80" : "text-muted-foreground",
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
            // right-hand seats on phones: the chip sits on the name box's inner side (else it sticks out past the edge)
            inner && "max-md:hidden",
            MARKER[seat.marker],
          )}
        >
          {seat.marker}
        </span>
      )}
      {seat.bet && <span className="text-[10.5px] font-bold text-live md:text-xs">{seat.bet}</span>}
    </div>
  );
}
