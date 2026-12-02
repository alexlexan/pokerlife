import { cn } from "@/lib/utils";

/** Frosted label used only on top of photos. */
export function GlassPill({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn("glass inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold", className)}
      {...props}
    />
  );
}
