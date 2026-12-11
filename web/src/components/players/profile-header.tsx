"use client";

import { RemoteImage } from "@/components/ui/remote-image";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@/i18n/navigation";
import type { PlayerDetail } from "@/types/api";
import { LiveBadge } from "@/components/ui/live-badge";
import { segmentedRing } from "@/components/stories/story-group-bubble";
import { localName, playerChannelUrl, slugGradient, streamUrl } from "@/lib/derive";
import { formatMoney, formatNumber } from "@/lib/format";
import { playerFollowersQuery } from "@/lib/queries";
import { SubscribePlayerButton } from "@/features/subscribe";
import { pill } from "@/components/ui/pill";

const LINK_CLASS = pill({ tone: "ghost", size: "md" });

/** Instagram-style profile head: avatar with a story ring, name, numbers, bio, actions. */
export function ProfileHeader({
  player,
  rank,
  storyCount,
  storiesSeen,
  onOpenStories,
}: {
  player: PlayerDetail;
  rank: number;
  storyCount: number;
  storiesSeen: boolean;
  onOpenStories: () => void;
}) {
  const t = useTranslations("players");
  const locale = useLocale();
  const format = useFormatter();
  const name = localName(player, locale);
  // The profile is a cached page: the followers count is re-read live (and moves ±1 on subscribe at once).
  const { data: followers } = useQuery(playerFollowersQuery(player.id, player.slug));
  const followersCount = followers?.followersCount ?? player.followersCount ?? 0;
  const bio = (locale === "ru" && player.bioRu) || player.bio;
  const live = player.streams.find((s) => s.isLive);
  const place = [player.country, player.city].filter(Boolean).join(" · ");
  const meta = [place && `${player.flagEmoji ?? ""} ${place}`.trim(), rank > 0 && t("rank", { rank })].filter(Boolean).join(" · ");

  const twitch = playerChannelUrl("TWITCH", player.streams, player.twitchChannel);
  const youtube = playerChannelUrl("YOUTUBE", player.streams, player.youtubeChannel);
  const links = [
    player.tgChannel && { label: "Telegram", href: `https://t.me/${player.tgChannel}` },
    twitch && { label: "Twitch", href: twitch },
    youtube && { label: "YouTube", href: youtube },
    player.hendonmobId && { label: "HendonMob", href: `https://pokerdb.thehendonmob.com/player.php?a=p&n=${player.hendonmobId}` },
  ].filter(Boolean) as { label: string; href: string }[];

  const postsCount = player.postsCount ?? player.posts.length;
  const stats: [string, string, boolean][] = [
    [String(postsCount), t("postsShort", { count: postsCount }), false],
    [formatNumber(format, followersCount, { notation: "compact" }), t("followersShort", { count: followersCount }), false],
    [player.totalLive != null ? formatMoney(player.totalLive, "USD", locale, true) : "—", t("earningsShort"), true],
  ];

  const avatar = (
    <span className="absolute inset-[8px] overflow-hidden rounded-full bg-surface-2 md:inset-[10px]">
      {player.photoUrl ? (
        <RemoteImage src={player.photoUrl} alt={name} fill loading="eager" fetchPriority="high" sizes="168px" className="object-cover object-top" />
      ) : (
        <span className="num grid size-full place-items-center text-4xl text-white" style={{ background: slugGradient(player.slug) }}>
          {name[0]}
        </span>
      )}
    </span>
  );

  return (
    <section className="mx-auto flex max-w-[960px] flex-col gap-4 pt-6 md:flex-row md:items-center md:gap-14 md:pt-11">
      <div className="flex items-center gap-5 md:block">
        {storyCount > 0 ? (
          <button type="button" onClick={onOpenStories} aria-label={t("stories")} className="relative block size-[92px] shrink-0 cursor-pointer md:size-[168px]">
            <span aria-hidden className="absolute inset-0 rounded-full" style={segmentedRing(storyCount, storiesSeen)} />
            {avatar}
          </button>
        ) : (
          <div className="relative size-[92px] shrink-0 md:size-[168px]">{avatar}</div>
        )}
        {/* Mobile: numbers next to the avatar */}
        <Stats stats={stats} className="flex flex-1 justify-around text-center md:hidden" />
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
        <Stats stats={stats} className="my-5 hidden gap-8 md:flex" />
        {bio && <p className="mt-2 max-w-[520px] text-sm leading-relaxed md:mt-0 md:text-15">{bio}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2.5 md:mt-5">
          <SubscribePlayerButton playerId={player.id} variant="solid" />
          {live && (
            <Link href={streamUrl(live)} className={LINK_CLASS}>
              {t("watchLive")}
            </Link>
          )}
          {links.map((l) => (
            <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
              {l.label}
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

function Stats({ stats, className }: { stats: [string, string, boolean][]; className: string }) {
  return (
    <div className={className}>
      {stats.map(([value, label, accent]) => (
        <div key={label}>
          <span className={accent ? "num text-[17px] text-brand md:text-xl" : "num text-[17px] md:text-xl"}>{value}</span>{" "}
          <span className="block text-xs text-muted-foreground md:inline md:text-sm">{label}</span>
        </div>
      ))}
    </div>
  );
}
