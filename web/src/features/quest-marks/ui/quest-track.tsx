"use client";
// Put at the end of a post / stream / festival / rules / term page: tracks the quests I took (use-quest-track.ts) and
// shows the plate. Renders nothing visible for a guest or without taken quests.
import type { QuestTarget } from "../lib/targets";
import { useQuestTrack } from "../model/use-quest-track";
import { QuestPlate } from "./quest-plate";

export type QuestTrackProps = { targets: QuestTarget[]; className?: string };

export const QuestTrack = ({ targets, className }: QuestTrackProps) => {
  const { sentinelRef, ids } = useQuestTrack(targets);
  return (
    <>
      {/* keyed by the targets: a new post in the modal gets a fresh observer, so its end must be seen again */}
      {sentinelRef && <div key={ids} ref={sentinelRef} aria-hidden className="h-px" />}
      <QuestPlate targets={targets} className={className} />
    </>
  );
};
