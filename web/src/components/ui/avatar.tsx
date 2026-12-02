import { RemoteImage } from "@/components/ui/remote-image";
import { cn } from "@/lib/utils";

export function Avatar({ src, name, className }: { src?: string | null; name: string; className?: string }) {
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
  return (
    <span
      className={cn(
        "relative inline-grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 text-xs-plus font-semibold text-muted-foreground",
        className,
      )}
    >
      {src ? (
        <RemoteImage src={src} alt={name} fill sizes="64px" className="object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}
