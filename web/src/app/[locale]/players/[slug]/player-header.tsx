"use client";

import { useMemo, useState } from "react";
import type { PlayerDetail } from "@/types/api";
import { useStories } from "@/hooks/use-stories";
import { useSeenStories } from "@/hooks/use-seen-stories";
import { ProfileHeader } from "@/components/players/profile-header";
import { StoryRail } from "@/components/stories/story-rail";
import { StoryViewer } from "@/components/stories/story-viewer";
import { groupStories, type StoryGroup } from "@/lib/stories";

/**
 * Profile head + the player's stories. Stories stay client-side: they are grouped by the viewer's
 * time zone, which the server does not know.
 */
export function PlayerHeader({ player, rank }: { player: PlayerDetail; rank: number }) {
  const { data: stories } = useStories({ player: player.slug });
  const { seen, markSeen } = useSeenStories();
  const [viewer, setViewer] = useState<{ groups: StoryGroup[]; start: number } | null>(null);
  const groups = useMemo(() => groupStories(stories ?? [], seen), [stories, seen]);
  const latestGroup = groups[0];

  return (
    <>
      <ProfileHeader
        player={player}
        rank={rank}
        storyCount={latestGroup?.stories.length ?? 0}
        storiesSeen={latestGroup?.seen ?? true}
        onOpenStories={() => setViewer({ groups, start: 0 })}
      />

      {groups.length > 0 && (
        <div className="mx-auto mt-7 max-w-[960px] md:mt-9">
          <StoryRail labels="day" groups={groups} onOpen={(start) => setViewer({ groups, start })} />
        </div>
      )}

      {viewer && (
        <StoryViewer groups={viewer.groups} startGroup={viewer.start} onSeen={markSeen} onClose={() => setViewer(null)} />
      )}
    </>
  );
}
