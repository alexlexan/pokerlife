import { cn } from "@/lib/utils";
import { Tile } from "./tile";

export function StatTile({
  label,
  value,
  sub,
  tone = "default",
  className,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "accent";
  className?: string;
}) {
  return (
    <Tile className={cn("flex flex-col gap-1.5 px-4 py-3.5 md:px-5 md:py-4", className)}>
      <span className="eyebrow">{label}</span>
      <span className={cn("num truncate text-xl leading-tight md:text-[28px]", tone === "accent" && "text-brand")}>
        {value}
      </span>
      {sub && <span className="truncate text-xs text-muted-foreground">{sub}</span>}
    </Tile>
  );
}
