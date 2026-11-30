"use client";

import { Fragment } from "react";
import type { StoryGroup } from "@/lib/stories";
import { StoryGroupBubble } from "./story-group-bubble";
import { useStoryLabels } from "./use-story-labels";

/** Horizontal row of day-groups with a vertical day label where the day changes. */
export function StoryRail({
  groups,
  onOpen,
  labels = "source",
}: {
  groups: StoryGroup[];
  onOpen: (index: number) => void;
  /** "source": name + day (home); "day": day + count (a player's own profile, where the name is redundant) */
  labels?: "source" | "day";
}) {
  const { nameOf, dayOf, countOf } = useStoryLabels();
  return (
    <div className="no-scrollbar -mx-4 flex items-start gap-3 overflow-x-auto px-4 md:mx-0 md:gap-4 md:px-0">
      {groups.map((group, i) => {
        const day = dayOf(group);
        const showSeparator = labels === "source" && i > 0 && !group.seen && day !== dayOf(groups[i - 1]);
        return (
          <Fragment key={group.key}>
            {showSeparator && (
              <span
                aria-hidden
                className="flex h-[76px] w-4 shrink-0 rotate-180 items-center justify-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground [writing-mode:vertical-rl]"
              >
                {day}
              </span>
            )}
            <StoryGroupBubble
              group={group}
              name={labels === "day" ? day : nameOf(group)}
              dayLabel={labels === "day" ? countOf(group) : day}
              onClick={() => onOpen(i)}
            />
          </Fragment>
        );
      })}
    </div>
  );
}
