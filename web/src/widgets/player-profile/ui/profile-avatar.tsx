"use client";

import { useTranslations } from "next-intl";
import type { PlayerDetail } from "@/types/api";
import { segmentedRing } from "@/components/stories/story-group-bubble";
import { PlayerPhoto } from "@/entities/player";

type ProfileAvatarProps = {
  player: PlayerDetail;
  name: string;
  /** Stories of the latest day: a segmented ring that opens them; 0 = a plain avatar. */
  storyCount: number;
  storiesSeen: boolean;
  onOpenStories: () => void;
};

const SIZE = "relative block size-[92px] shrink-0 md:size-[168px]";

/** Big round photo; with stories it is ringed (one segment per story) and opens the viewer. */
export const ProfileAvatar = ({ player, name, storyCount, storiesSeen, onOpenStories }: ProfileAvatarProps) => {
  const t = useTranslations("players");
  const photo = (
    <span className="absolute inset-[8px] overflow-hidden rounded-full bg-surface-2 md:inset-[10px]">
      <PlayerPhoto player={player} name={name} sizes="168px" initialClassName="text-4xl" priority />
    </span>
  );

  if (storyCount === 0) return <div className={SIZE}>{photo}</div>;

  return (
    <button type="button" onClick={onOpenStories} aria-label={t("stories")} className={`${SIZE} cursor-pointer`}>
      <span aria-hidden className="absolute inset-0 rounded-full" style={segmentedRing(storyCount, storiesSeen)} />
      {photo}
    </button>
  );
};
