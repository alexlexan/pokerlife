"use client";

import { RemoteImage } from "@/components/ui/remote-image";
import { cn } from "@/lib/utils";
import type { StoryGroup } from "@/lib/stories";

const RING_MASK = "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2.5px))";
const MAX_SEGMENTS = 8;

/** Ring split into one segment per story (capped), grey once the whole group is seen. */
export function segmentedRing(count: number, seen: boolean): React.CSSProperties {
  const n = Math.max(1, Math.min(count, MAX_SEGMENTS));
  const gap = n > 1 ? 14 : 0;
  const color = seen ? "var(--line)" : "var(--accent-brand)";
  return {
    background: `repeating-conic-gradient(from ${gap / 2}deg, ${color} 0 calc(360deg / ${n} - ${gap}deg), transparent 0 calc(360deg / ${n}))`,
    WebkitMask: RING_MASK,
    mask: RING_MASK,
  };
}

export function StoryGroupBubble({
  group,
  name,
  dayLabel,
  onClick,
}: {
  group: StoryGroup;
  name: string;
  dayLabel: string;
  onClick: () => void;
}) {
  const photo = group.player?.photoUrl;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${name} · ${dayLabel} · ${group.stories.length}`}
      className="flex w-[84px] shrink-0 cursor-pointer flex-col items-center focus:outline-none"
    >
      <span className="relative block size-[76px]">
        <span
          aria-hidden
          className={cn(
            "absolute inset-0 rounded-full",
            !group.seen && "drop-shadow-[0_0_3px_color-mix(in_srgb,var(--accent-brand)_45%,transparent)]",
          )}
          style={segmentedRing(group.stories.length, group.seen)}
        />
        <span className="absolute inset-[7px] overflow-hidden rounded-full bg-surface-2">
          {photo ? (
            <RemoteImage src={photo} alt={name} fill sizes="64px" className="object-cover" />
          ) : (
            <video
              src={group.stories[group.stories.length - 1].s3Url}
              className="size-full object-cover"
              preload="metadata"
              muted
              playsInline
              onLoadedMetadata={(e) => {
                e.currentTarget.currentTime = 0.1;
              }}
            />
          )}
        </span>
      </span>
      <b className={cn("mt-2 max-w-[84px] truncate text-xs font-semibold", group.seen && "font-medium text-muted-foreground")}>
        {name}
      </b>
      <small className="text-2xs text-muted-foreground">{dayLabel}</small>
    </button>
  );
}
