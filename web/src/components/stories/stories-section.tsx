"use client";

import { useMemo, useState } from "react";
import { useStories } from "@/hooks/use-stories";
import { StoryCard } from "./story-card";
import { StoryViewer } from "./story-viewer";

const TWO_DAYS_MS = 48 * 60 * 60 * 1000;

export function StoriesSection() {
  const { data: stories, isLoading } = useStories();
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const now = useMemo(() => Date.now(), []);

  if (isLoading) return <StoriesSkeleton />;
  if (!stories?.length) return null;

  return (
    <section className="border-y border-border py-5">
      <div className="container mx-auto px-4">
        {/* Badge header */}
        <div className="mb-4 flex items-center gap-2">
          <div className="h-5 w-0.5 shrink-0 rounded-sm bg-primary" />
          <span className="text-[11px] font-semibold uppercase tracking-[2px] text-primary">
            Истории
          </span>
        </div>

        {/* Stories row */}
        <div
          className="flex gap-3 overflow-x-auto"
          style={{ scrollbarWidth: "none" }}
        >
          {stories.map((story, i) => (
            <StoryCard
              key={story.id}
              story={story}
              onClick={() => setViewerIndex(i)}
              isNew={now - new Date(story.date).getTime() < TWO_DAYS_MS}
            />
          ))}
        </div>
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
    <section className="border-y border-border py-5">
      <div className="container mx-auto px-4">
        <div className="mb-4 flex items-center gap-2">
          <div className="h-5 w-0.5 animate-pulse rounded-sm bg-muted" />
          <div className="h-3 w-16 animate-pulse rounded bg-muted" />
        </div>
        <div
          className="flex gap-3 overflow-x-auto"
          style={{ scrollbarWidth: "none" }}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex shrink-0 flex-col items-center gap-1.5">
              <div className="h-[72px] w-[72px] animate-pulse rounded-full bg-muted" />
              <div className="h-2.5 w-12 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
