"use client";

import { GalleryHorizontal, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";
import { FOCUS_RING } from "@/lib/ui";

export type ViewMode = "grid" | "carousel";

const ON = "bg-ink text-ground";
const OFF = "text-muted-foreground hover:text-foreground";
// before hydration: the stored view on <html data-feed-view> (FEED_VIEW_SCRIPT) picks the highlighted button
const PENDING: Record<ViewMode, string> = {
  grid: `${OFF} [html[data-feed-view=grid]_&]:bg-ink [html[data-feed-view=grid]_&]:text-ground`,
  carousel: `${ON} [html[data-feed-view=grid]_&]:bg-transparent [html[data-feed-view=grid]_&]:text-muted-foreground`,
};

export function ViewToggle({
  value,
  onChange,
  labels,
}: {
  /** null: not known yet (before hydration) — the stored view on <html data-feed-view> is highlighted through CSS. */
  value: ViewMode | null;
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
            value === null ? PENDING[mode] : value === mode ? ON : OFF,
          )}
        >
          <Icon className="size-[18px]" />
        </button>
      ))}
    </div>
  );
}
