// Doop QuizOption (cu10v9ono4): an answer of «Кто выиграл?» — the player's two cards, name, hand (after the reveal)
// and a round mark. idle / picked; after the reveal: correct (accent ✓), wrong (red ✕), reveal (the right answer
// after a wrong pick: dashed accent, ✓).
import type { ReactNode } from "react";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

export type QuizOptionState = "idle" | "picked" | "correct" | "wrong" | "reveal";

export function QuizOption({
  state = "idle",
  name,
  hand,
  cards,
  disabled,
  onClick,
}: {
  state?: QuizOptionState;
  name: string;
  hand?: string;
  cards?: ReactNode;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const showHand = hand && state !== "idle" && state !== "picked";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={state === "picked" || state === "correct" || state === "wrong"}
      className={cn(
        "flex min-h-16 w-full items-center gap-3.5 rounded-lg border-[1.5px] border-line bg-surface px-4 py-3 text-left text-ink",
        "cursor-pointer transition-colors enabled:hover:border-ink/50 disabled:cursor-default",
        FOCUS_RING,
        state === "picked" && "border-ink",
        state === "correct" && "border-brand bg-[color-mix(in_srgb,var(--accent-brand)_12%,var(--surface))]",
        state === "wrong" && "border-destructive bg-[color-mix(in_srgb,var(--destructive)_12%,var(--surface))]",
        state === "reveal" && "border-dashed border-brand",
      )}
    >
      {cards && <span className="flex flex-none gap-[3px]">{cards}</span>}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="text-[15px] font-semibold">{name}</b>
        {showHand && <span className="text-[12.5px] leading-snug text-muted-foreground">{hand}</span>}
      </span>
      <span
        aria-hidden
        className={cn(
          "grid size-[26px] flex-none place-items-center rounded-full border-[1.5px] border-line text-sm font-extrabold",
          state === "correct" && "border-brand bg-brand text-brand-foreground",
          state === "wrong" && "border-destructive bg-destructive text-white",
          state === "reveal" && "text-brand",
        )}
      >
        {state === "correct" || state === "reveal" ? "✓" : state === "wrong" ? "✕" : null}
      </span>
    </button>
  );
}
