import Image from "next/image";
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
        "relative inline-grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 text-[11px] font-semibold text-muted-foreground",
        className,
      )}
    >
      {src ? <Image src={src} alt={name} fill sizes="64px" unoptimized className="object-cover" /> : initials}
    </span>
  );
}
