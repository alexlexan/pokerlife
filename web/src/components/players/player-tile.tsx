import { RemoteImage } from "@/components/ui/remote-image";
import { Link } from "@/i18n/navigation";
import type { Player } from "@/types/api";
import { GlassPill } from "@/components/ui/glass-pill";
import { localName, slugGradient } from "@/lib/derive";
import { formatMoney } from "@/lib/format";
import { SubscribePlayerButton } from "@/features/subscribe";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

export function PlayerTile({
  player,
  rank,
  live,
  locale,
  liveLabel,
}: {
  player: Player;
  rank: number;
  live: boolean;
  locale: string;
  liveLabel: string;
}) {
  const name = localName(player, locale);
  return (
    <Link
      href={`/players/${player.slug}`}
      className={cn(FOCUS_RING, "group block overflow-hidden rounded-tile border border-ink/9 bg-surface shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] transition-transform motion-safe:hover:-translate-y-[3px]")}
    >
      <div className="relative aspect-square overflow-hidden bg-surface-2">
        {player.photoUrl ? (
          <RemoteImage src={player.photoUrl} alt={name} fill sizes="(min-width: 1024px) 300px, 50vw" className="object-cover object-top" />
        ) : (
          <div
            className="num absolute inset-0 grid place-items-center text-6xl text-white/85"
            style={{ background: slugGradient(player.slug) }}
          >
            {name[0]}
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-surface to-transparent" />
        <GlassPill className="num absolute left-3 top-3 px-2.5 py-1 text-xs">#{rank}</GlassPill>
        {live && (
          <span className="absolute right-3 top-3 rounded-full bg-live px-2 py-1 text-2xs font-bold uppercase tracking-[0.12em] text-live-foreground">
            {liveLabel}
          </span>
        )}
      </div>
      <div className="relative -mt-4 px-3.5 pb-3.5 md:px-4 md:pb-4">
        <span className="eyebrow block truncate">
          {player.flagEmoji} {player.country}
        </span>
        <h3 className="mb-3 mt-1 truncate text-sm md:text-[17px]">{name}</h3>
        <div className="flex items-center justify-between gap-2">
          <b className="num text-[17px] text-brand md:text-xl">
            {player.totalLive != null ? formatMoney(player.totalLive, "USD", locale, true) : "—"}
          </b>
          <SubscribePlayerButton playerId={player.id} className="hidden md:inline-flex" />
        </div>
      </div>
    </Link>
  );
}
