// Doop QuizProgress (c1apm2ouil): «Раздача N из 10» and a segmented bar (right / wrong / current / to do).
import { cn } from "@/lib/utils";

export type QuizSegment = "ok" | "no" | "cur" | "todo";

export function QuizProgress({ label, segments }: { label: string; segments: QuizSegment[] }) {
  return (
    <div className="flex items-center gap-3 text-ink md:gap-[18px]">
      <span className="text-xs font-semibold whitespace-nowrap md:text-13">{label}</span>
      <div className="flex flex-1 gap-1" aria-hidden>
        {segments.map((s, i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 flex-1 rounded-[3px] bg-surface-2",
              s === "ok" && "bg-brand",
              s === "no" && "bg-destructive",
              s === "cur" && "bg-ink",
            )}
          />
        ))}
      </div>
    </div>
  );
}
