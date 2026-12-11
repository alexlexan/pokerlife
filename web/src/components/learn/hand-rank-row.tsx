// Doop HandRankRow (csm8dgurtk): place, name, one-line explanation, odds and five cards.
// From md one row (cards on the right); below md the cards go under the text, as in the mobile frame.
import type { CardSpec } from "@/content/learn/types";
import { specCode, specState } from "@/lib/learn/cards";
import { cn } from "@/lib/utils";
import { PlayingCard } from "./playing-card";

export function HandRankRow({
  place,
  name,
  cards,
  text,
  odds,
}: {
  place: number;
  name: string;
  cards: CardSpec[];
  text: React.ReactNode;
  odds?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start gap-x-3 gap-y-3 rounded-lg border bg-surface p-3.5 text-ink",
        "md:flex-nowrap md:items-center md:gap-[22px] md:px-[22px] md:py-[18px]",
        place === 1 ? "border-brand/45 md:border-line" : "border-line",
      )}
    >
      <span className="grid size-8 flex-none place-items-center rounded-full bg-brand/16 font-display text-sm font-bold text-brand-text md:size-10 md:text-base">
        {place}
      </span>
      <div className="min-w-0 flex-1">
        <b className="block font-display text-base tracking-[-0.03em] md:text-[19px]">{name}</b>
        <p className="mt-1.5 text-13 leading-normal text-muted-foreground md:text-sm">{text}</p>
        {odds && <span className="mt-2 inline-block text-xs font-semibold text-live-text">{odds}</span>}
      </div>
      <div className="flex w-full flex-none gap-1 pl-11 md:w-auto md:gap-1.5 md:pl-0">
        {cards.map((c, i) => (
          <PlayingCard key={i} code={specCode(c)} state={specState(c)} size="sm" />
        ))}
      </div>
    </div>
  );
}
