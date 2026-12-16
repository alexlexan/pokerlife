// Razz and stud rows: no board, so instead of the oval table the three hands lie on a felt panel, one row each — the
// seat's name box (as in TableSeat), the face-down cards as backs (stud's two) and the open cards. After the answer
// each row may show a label under the name — razz: its low («8-6-4-3-2»); stud: «бринг-ин» / the open hand
// («пара девяток»); card states: lib/learn/quiz-cards.ts.
// A tap on a row answers — a pointer shortcut only, like the table seats: the answer bar has the same buttons.
import type { CardSpec } from "@/content/learn/types";
import { PlayingCard } from "@/components/learn/playing-card";
import { specCode, specState } from "@/lib/learn/cards";
import { cn } from "@/lib/utils";

export type RazzRow = {
  name: string;
  cards: CardSpec[];
  /** Face-down cards drawn as backs before the open ones (stud: 2). */
  down?: number;
  label?: string;
  winner?: boolean;
};

type RazzRowsProps = { street: string; rows: RazzRow[]; onRow?: (i: number) => void; className?: string };

export const RazzRows = ({ street, rows, onRow, className }: RazzRowsProps) => (
  <div
    className={cn(
      "flex flex-col gap-2 rounded-[28px] px-3 pt-2.5 pb-3.5 md:gap-3 md:rounded-[40px] md:px-8 md:pt-4 md:pb-6",
      "bg-[radial-gradient(90%_80%_at_50%_40%,var(--felt-hi)_0%,var(--felt)_55%,var(--felt-lo)_100%)]",
      "shadow-[0_0_0_7px_var(--rail),0_0_0_9px_var(--rail-edge),0_20px_40px_rgb(0_0_0/0.5),inset_0_0_40px_rgb(0_0_0/0.35)]",
      "md:shadow-[0_0_0_10px_var(--rail),0_0_0_12px_var(--rail-edge),0_30px_60px_rgb(0_0_0/0.5),inset_0_0_60px_rgb(0_0_0/0.35)]",
      className,
    )}
  >
    <span className="text-center text-[9.5px] font-bold tracking-[0.14em] text-white/70 uppercase md:text-xs-plus md:tracking-[0.18em]">
      {street}
    </span>
    {rows.map((r, i) => (
      <div
        key={i}
        onClick={onRow && (() => onRow(i))}
        className={cn(
          "flex items-center gap-2.5 md:gap-5",
          onRow && "cursor-pointer rounded-xl transition-transform hover:scale-[1.02] active:scale-[0.99]",
        )}
      >
        <div
          className={cn(
            "flex w-[74px] flex-none flex-col items-center rounded-[9px] border px-1.5 py-[3px] shadow-[0_6px_16px_rgb(0_0_0/0.35)] md:w-[112px] md:rounded-xl md:px-3 md:py-1.5",
            "short:md:w-[96px] short:md:py-[3px]",
            r.winner ? "border-brand-solid bg-brand-solid text-brand-foreground" : "border-line bg-ground/88 text-ink",
          )}
        >
          <b className="max-w-full truncate text-xs-plus font-semibold md:text-13">{r.name}</b>
          {r.label && (
            <span className={cn("max-w-full text-center text-[10px] leading-tight tabular-nums md:text-xs", !r.winner && "text-muted-foreground")}>
              {r.label}
            </span>
          )}
        </div>
        {/* phones: zoomed like the table seats; seven cards then take ~225 px */}
        <div className="flex gap-[3px] pt-1.5 [zoom:0.72] md:gap-1.5 md:[zoom:1] short:md:[zoom:0.8]">
          {Array.from({ length: r.down ?? 0 }, (_, k) => (
            <PlayingCard key={`x${k}`} code="xx" size="sm" />
          ))}
          {r.cards.map((c, k) => (
            <PlayingCard key={k} code={specCode(c)} state={specState(c)} size="sm" />
          ))}
        </div>
      </div>
    ))}
  </div>
);
