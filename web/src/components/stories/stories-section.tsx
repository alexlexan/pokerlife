"use client";

import { Fragment, useMemo, useState } from "react";
import { useStories } from "@/hooks/use-stories";
import { useSeenStories } from "@/hooks/use-seen-stories";
import { groupStories, type StoryGroup } from "@/lib/stories";
import { StoryGroupBubble } from "./story-group-bubble";
import { StoryViewer } from "./story-viewer";
import { useStoryLabels } from "./use-story-labels";

/** Stories rail: one bubble per source × day, e.g. «Артём · сегодня (5)» and «Артём · вчера (3)». */
export function StoriesSection({ player }: { player?: string } = {}) {
  const { data: stories, isLoading } = useStories({ player });
  const { seen, markSeen } = useSeenStories();
  const { nameOf, dayOf, ready } = useStoryLabels();
  const groups = useMemo(() => groupStories(stories ?? [], seen), [stories, seen]);
  // The viewer gets a snapshot: marking stories as seen must not reorder groups under it.
  const [viewer, setViewer] = useState<{ groups: StoryGroup[]; start: number } | null>(null);

  if (isLoading || !ready) return <StoriesSkeleton />;
  if (!groups.length) return null;

  const todayLabel = dayOf(groups[0]);

  return (
    <section className="pb-2 pt-5 md:pt-6">
      <div className="no-scrollbar -mx-4 flex items-start gap-3 overflow-x-auto px-4 md:mx-0 md:gap-4 md:px-0">
        {groups.map((group, i) => {
          const day = dayOf(group);
          const prevDay = i > 0 ? dayOf(groups[i - 1]) : todayLabel;
          const showSeparator = i > 0 && !group.seen && day !== prevDay;
          return (
            <Fragment key={group.key}>
              {showSeparator && <DaySeparator label={day} />}
              <StoryGroupBubble
                group={group}
                name={nameOf(group)}
                dayLabel={day}
                onClick={() => setViewer({ groups, start: i })}
              />
            </Fragment>
          );
        })}
      </div>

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

function DaySeparator({ label }: { label: string }) {
  return (
    <span
      aria-hidden
      className="flex h-[76px] w-4 shrink-0 rotate-180 items-center justify-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground [writing-mode:vertical-rl]"
    >
      {label}
    </span>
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
