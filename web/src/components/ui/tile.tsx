import { cn } from "@/lib/utils";

/** Bento tile: surface, hairline border, inner top highlight. */
export function Tile({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[22px] border border-ink/9 bg-surface shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]",
        className,
      )}
      {...props}
    />
  );
}
