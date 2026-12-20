// web/src/widgets/points-chip/ui/chip-styles.ts — classes shared by the signed-in and the guest chip.
import { cn } from "@/lib/utils";

/** the accent pill on the chip: «Забрать +10» (daily bonus) or a guest's «Забрать +15» */
export const CHECKIN =
  "cursor-pointer rounded-full bg-brand text-xs font-semibold text-brand-foreground transition-opacity hover:opacity-88 disabled:opacity-60";

export const chipClass = (className?: string) =>
  cn("flex h-9 items-center gap-1 rounded-full border border-ink/9 bg-surface pl-2.5 pr-1", className);
