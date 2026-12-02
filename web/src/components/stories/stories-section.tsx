"use client";

import { useMemo, useState } from "react";
import { useStories } from "@/hooks/use-stories";
import { useSeenStories } from "@/hooks/use-seen-stories";
import { groupStories, type StoryGroup } from "@/lib/stories";
import { StoryRail } from "./story-rail";
import { StoryViewer } from "./story-viewer";
import { useStoryLabels } from "./use-story-labels";

/** Stories rail: one bubble per source × day, e.g. «Артём · сегодня (5)» and «Артём · вчера (3)». */
export function StoriesSection({ player }: { player?: string } = {}) {
  const { data: stories, isLoading } = useStories({ player });
  const { seen, markSeen } = useSeenStories();
  const { ready } = useStoryLabels();
  const groups = useMemo(() => groupStories(stories ?? [], seen), [stories, seen]);
  // The viewer gets a snapshot: marking stories as seen must not reorder groups under it.
  const [viewer, setViewer] = useState<{ groups: StoryGroup[]; start: number } | null>(null);

  if (isLoading || !ready) return <StoriesSkeleton />;
  if (!groups.length) return null;

  return (
    <section className="pb-2 pt-5 md:pt-6">
      <StoryRail groups={groups} onOpen={(start) => setViewer({ groups, start })} />

      {viewer && (
        <StoryViewer
          groups={viewer.groups}
          startGroup={viewer.start}
          onSeen={markSeen}
          onClose={() => setViewer(null)}
        />
      )}
    </section>
  );
}

function StoriesSkeleton() {
  return (
    <section className="pb-2 pt-5 md:pt-6">
      <div className="no-scrollbar flex gap-3 overflow-x-auto md:gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex w-[84px] shrink-0 flex-col items-center gap-2">
            <div className="size-[76px] animate-pulse rounded-full bg-surface-2" />
            <div className="h-2.5 w-12 animate-pulse rounded bg-surface-2" />
          </div>
        ))}
      </div>
    </section>
  );
}
