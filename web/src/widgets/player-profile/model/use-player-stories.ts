"use client";

import { useMemo, useState } from "react";
import { useSeenStories } from "@/hooks/use-seen-stories";
import { useStories } from "@/hooks/use-stories";
import { groupStories, type StoryGroup } from "@/lib/stories";

/**
 * The player's stories grouped by day in the viewer's time zone (client-side: the server doesn't know it),
 * which ones are seen, and the open viewer.
 */
export const usePlayerStories = (slug: string) => {
  const { data: stories } = useStories({ player: slug });
  const { seen, markSeen } = useSeenStories();
  const [viewer, setViewer] = useState<{ groups: StoryGroup[]; start: number } | null>(null);
  const groups = useMemo(() => groupStories(stories ?? [], seen), [stories, seen]);

  return {
    groups,
    latest: groups[0],
    viewer,
    open: (start: number) => setViewer({ groups, start }),
    close: () => setViewer(null),
    markSeen,
  };
};
