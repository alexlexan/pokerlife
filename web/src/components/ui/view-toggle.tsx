"use client";

import { GalleryHorizontal, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";
import { FOCUS_RING } from "@/lib/ui";

export type ViewMode = "grid" | "carousel";

export function ViewToggle({
  value,
  onChange,
  labels,
}: {
  value: ViewMode;
  onChange: (value: ViewMode) => void;
  labels: Record<ViewMode, string>;
}) {
  const options: [ViewMode, typeof LayoutGrid][] = [
    ["grid", LayoutGrid],
    ["carousel", GalleryHorizontal],
  ];
  return (
    <div role="radiogroup" className="inline-flex gap-0.5 rounded-full border border-ink/10 bg-surface p-[3px]">
      {options.map(([mode, Icon]) => (
        <button
          key={mode}
          type="button"
          role="radio"
          aria-checked={value === mode}
          aria-label={labels[mode]}
          title={labels[mode]}
          onClick={() => onChange(mode)}
          className={cn(
            "grid h-[30px] w-9 cursor-pointer place-items-center rounded-full transition-colors",
            FOCUS_RING,
            value === mode ? "bg-ink text-ground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="size-[18px]" />
        </button>
      ))}
    </div>
  );
}
