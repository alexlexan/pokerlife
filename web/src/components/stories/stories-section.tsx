"use client";

import { useState } from "react";
import { useNow } from "@/hooks/use-now";
import { useStories } from "@/hooks/use-stories";
import { StoryCard } from "./story-card";
import { StoryViewer } from "./story-viewer";

const TWO_DAYS_MS = 48 * 60 * 60 * 1000;

export function StoriesSection() {
  const { data: stories, isLoading } = useStories();
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const now = useNow();

  if (isLoading) return <StoriesSkeleton />;
  if (!stories?.length) return null;

  return (
    <section className="pb-2 pt-5 md:pt-6">
      <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 md:mx-0 md:gap-[18px] md:px-0">
        {stories.map((story, i) => (
          <StoryCard
            key={story.id}
            story={story}
            onClick={() => setViewerIndex(i)}
            isNew={now !== null && now - new Date(story.date).getTime() < TWO_DAYS_MS}
          />
        ))}
      </div>

      {viewerIndex !== null && (
        <StoryViewer
          stories={stories}
          currentIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onPrev={() =>
            setViewerIndex((prev) =>
              prev !== null && prev > 0 ? prev - 1 : prev
            )
          }
          onNext={() =>
            setViewerIndex((prev) => {
              if (prev === null) return null;
              return prev < stories.length - 1 ? prev + 1 : null;
            })
          }
        />
      )}
    </section>
  );
}

function StoriesSkeleton() {
  return (
    <section className="pb-2 pt-5 md:pt-6">
      <div className="no-scrollbar flex gap-3 overflow-x-auto md:gap-[18px]">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex shrink-0 flex-col items-center gap-2">
            <div className="size-[72px] animate-pulse rounded-full bg-surface-2" />
            <div className="h-2.5 w-12 animate-pulse rounded bg-surface-2" />
          </div>
        ))}
      </div>
    </section>
  );
}
