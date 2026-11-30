"use client";

import type { Story } from "@/types/api";

interface Props {
  story: Story;
  onClick: () => void;
  isNew: boolean;
}

export function StoryCard({ story, onClick, isNew }: Props) {
  const displayName = story.player?.nameRu ?? story.player?.nameEn ?? "—";

  const circle = (
    <div className="relative h-[72px] w-[72px] overflow-hidden rounded-full bg-surface-2">
      <video
        src={story.s3Url}
        className="absolute inset-0 h-full w-full object-cover"
        preload="metadata"
        muted
        playsInline
        onLoadedMetadata={(e) => {
          (e.target as HTMLVideoElement).currentTime = 0.1;
        }}
      />
    </div>
  );

  return (
    <button
      onClick={onClick}
      aria-label={`Story by ${displayName}`}
      className="flex shrink-0 cursor-pointer flex-col items-center gap-2 focus:outline-none"
    >
      <div
        className={
          isNew
            ? "rounded-full border-2 border-brand p-[3px] shadow-[0_0_18px_-4px_var(--accent-brand)]"
            : "rounded-full border-2 border-line p-[3px]"
        }
      >
        {circle}
      </div>
      <span className="w-[84px] truncate text-center text-xs text-muted-foreground">
        {displayName}
      </span>
    </button>
  );
}
