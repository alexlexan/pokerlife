import { cn } from "@/lib/utils";

export function LiveBadge({ label = "LIVE", className }: { label?: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-live px-2.5 py-1 text-xs-plus font-bold uppercase tracking-[0.12em] text-live-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--live)_45%,transparent)]",
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" />
      {label}
    </span>
  );
}

export function LiveDot({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block size-2 rounded-full bg-live shadow-[0_0_10px_var(--live)]",
        className,
      )}
    />
  );
}
