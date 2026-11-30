import { cn } from "@/lib/utils";

export function Chip({ active, className, ...props }: React.ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "inline-flex h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors",
        active
          ? "border-ink bg-ink text-ground"
          : "border-line bg-surface text-muted-foreground hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}
