import type { PlayerDetail } from "@/types/api";
import { playerChannelUrl } from "@/lib/derive";

export type ProfileLink = { label: string; href: string };

type LinkedPlayer = Pick<PlayerDetail, "tgChannel" | "twitchChannel" | "youtubeChannel" | "hendonmobId" | "streams">;

/** The player's profiles elsewhere: Telegram, Twitch, YouTube, Hendon Mob (profile buttons and schema.org sameAs). */
export const profileLinks = (player: LinkedPlayer): ProfileLink[] => {
  const twitch = playerChannelUrl("TWITCH", player.streams, player.twitchChannel);
  const youtube = playerChannelUrl("YOUTUBE", player.streams, player.youtubeChannel);
  const links: (ProfileLink | null)[] = [
    player.tgChannel ? { label: "Telegram", href: `https://t.me/${player.tgChannel}` } : null,
    twitch ? { label: "Twitch", href: twitch } : null,
    youtube ? { label: "YouTube", href: youtube } : null,
    player.hendonmobId
      ? { label: "HendonMob", href: `https://pokerdb.thehendonmob.com/player.php?a=p&n=${player.hendonmobId}` }
      : null,
  ];
  return links.filter((l): l is ProfileLink => l !== null);
};
