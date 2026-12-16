// Doop QuizOption (cu10v9ono4): an answer of «Кто выиграл?» — the player's name and two cards. Lives in the sticky
// answer bar; after the answer the bar shows the result instead, so the option has no reveal states. On short screens
// (globals.css `short`) only the name shows; `wideCards` (Omaha's four) show from md only, a phone column is too narrow.
import type { ReactNode } from "react";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

export function QuizOption({ name, cards, wideCards, onClick }: { name: string; cards?: ReactNode; wideCards?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-14 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-[1.5px] border-line bg-surface px-2 py-1.5 text-ink",
        "transition-colors hover:border-ink/50 md:min-h-[60px] md:flex-row md:justify-start md:gap-3 md:px-4 md:text-left",
        // short screens: the name only (the table shows the cards), one compact row with the split button
        "short:min-h-10 short:md:min-h-10 short:md:justify-center",
        FOCUS_RING,
      )}
    >
      {cards && <span className={cn("flex flex-none gap-[3px] md:order-first short:hidden", wideCards && "max-md:hidden")}>{cards}</span>}
      <b className="order-first text-sm font-semibold md:order-none md:text-[15px]">{name}</b>
    </button>
  );
}
