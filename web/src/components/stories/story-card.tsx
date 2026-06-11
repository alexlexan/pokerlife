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
    <div className="relative h-[72px] w-[72px] overflow-hidden rounded-full bg-background">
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
      className="flex shrink-0 flex-col items-center gap-1.5 focus:outline-none"
    >
      {isNew ? (
        <div className="rounded-full bg-linear-to-br from-primary to-orange-500 p-[2.5px]">
          {circle}
        </div>
      ) : (
        <div className="rounded-full border border-border p-px">
          {circle}
        </div>
      )}
      <span className="w-[72px] truncate text-center text-[10px] text-muted-foreground">
        {displayName}
      </span>
    </button>
  );
}
