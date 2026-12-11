"use client";

import type { PlayerDetail } from "@/types/api";
import { StoryRail } from "@/components/stories/story-rail";
import { StoryViewer } from "@/components/stories/story-viewer";
import { usePlayerStories } from "../model/use-player-stories";
import { ProfileHeader } from "./profile-header";

type PlayerHeaderProps = {
  player: PlayerDetail;
  rank: number;
};

/** Profile head + the player's stories rail and viewer. */
export const PlayerHeader = ({ player, rank }: PlayerHeaderProps) => {
  const stories = usePlayerStories(player.slug);

  return (
    <>
      <ProfileHeader
        player={player}
        rank={rank}
        storyCount={stories.latest?.stories.length ?? 0}
        storiesSeen={stories.latest?.seen ?? true}
        onOpenStories={() => stories.open(0)}
      />

      {stories.groups.length > 0 && (
        <div className="mx-auto mt-7 max-w-[960px] md:mt-9">
          <StoryRail labels="day" groups={stories.groups} onOpen={stories.open} />
        </div>
      )}

      {stories.viewer && (
        <StoryViewer
          groups={stories.viewer.groups}
          startGroup={stories.viewer.start}
          onSeen={stories.markSeen}
          onClose={stories.close}
        />
      )}
    </>
  );
};
