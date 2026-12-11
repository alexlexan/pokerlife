"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { PlayerDetail } from "@/types/api";
import { LiveBadge } from "@/components/ui/live-badge";
import { localName, streamUrl } from "@/lib/derive";
import { ProfileActions } from "./profile-actions";
import { ProfileAvatar } from "./profile-avatar";
import { ProfileStats } from "./profile-stats";

type ProfileHeaderProps = {
  player: PlayerDetail;
  rank: number;
  storyCount: number;
  storiesSeen: boolean;
  onOpenStories: () => void;
};

/** Instagram-style profile head: avatar with a story ring, name, numbers, bio, actions. */
export const ProfileHeader = ({ player, rank, storyCount, storiesSeen, onOpenStories }: ProfileHeaderProps) => {
  const t = useTranslations("players");
  const locale = useLocale();
  const name = localName(player, locale);
  const bio = (locale === "ru" && player.bioRu) || player.bio;
  const live = player.streams.find((s) => s.isLive);
  const place = [player.country, player.city].filter(Boolean).join(" · ");
  const meta = [place && `${player.flagEmoji ?? ""} ${place}`.trim(), rank > 0 && t("rank", { rank })].filter(Boolean).join(" · ");

  return (
    <section className="mx-auto flex max-w-[960px] flex-col gap-4 pt-6 md:flex-row md:items-center md:gap-14 md:pt-11">
      <div className="flex items-center gap-5 md:block">
        <ProfileAvatar player={player} name={name} storyCount={storyCount} storiesSeen={storiesSeen} onOpenStories={onOpenStories} />
        {/* Mobile: numbers next to the avatar */}
        <ProfileStats player={player} className="flex flex-1 justify-around text-center md:hidden" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-3.5">
          <h1 className="text-xl leading-none md:text-[34px]">{name}</h1>
          {live && (
            <Link href={streamUrl(live)} aria-label={t("watchLive")} className="transition-opacity hover:opacity-85">
              <LiveBadge />
            </Link>
          )}
        </div>
        {meta && <div className="mt-2 text-xs text-muted-foreground md:text-13">{meta}</div>}
        <ProfileStats player={player} className="my-5 hidden gap-8 md:flex" />
        {bio && <p className="mt-2 max-w-[520px] text-sm leading-relaxed md:mt-0 md:text-15">{bio}</p>}
        <ProfileActions player={player} live={live} />
      </div>
    </section>
  );
};
