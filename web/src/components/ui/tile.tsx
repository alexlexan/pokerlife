import { cn } from "@/lib/utils";

/** Bento tile: surface, hairline border, inner top highlight. `as="article"` for a card that is a post. */
export function Tile({ as: Tag = "div", className, ...props }: React.ComponentProps<"div"> & { as?: "div" | "article" }) {
  return (
    <Tag
      className={cn(
        "relative overflow-hidden rounded-tile border border-ink/9 bg-surface shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]",
        className,
      )}
      {...props}
    />
  );
}
