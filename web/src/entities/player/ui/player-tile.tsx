import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import type { Player } from "@/types/api";
import { GlassPill } from "@/components/ui/glass-pill";
import { localName } from "@/lib/derive";
import { formatMoney } from "@/lib/format";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { playerHref } from "../lib/player-href";
import { PlayerPhoto } from "./player-photo";

type PlayerTileProps = {
  player: Player;
  rank: number;
  live: boolean;
  locale: string;
  liveLabel: string;
  /** Beside the earnings on desktop, e.g. the subscribe button. */
  action?: ReactNode;
};

/** Players list tile: square photo with rank and live badges, country, name and career earnings. */
export const PlayerTile = ({ player, rank, live, locale, liveLabel, action }: PlayerTileProps) => {
  const name = localName(player, locale);
  return (
    <Link
      href={playerHref(player.slug)}
      className={cn(
        FOCUS_RING,
        "group block overflow-hidden rounded-tile border border-ink/9 bg-surface shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] transition-transform motion-safe:hover:-translate-y-[3px]",
      )}
    >
      <div className="relative aspect-square overflow-hidden bg-surface-2">
        <PlayerPhoto player={player} name={name} sizes="(min-width: 1024px) 300px, 50vw" initialClassName="text-6xl text-white/85" />
        <div className="absolute inset-x-0 bottom-0 h-[45%] bg-linear-to-t from-surface to-transparent" />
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
            {player.totalEarnings != null ? formatMoney(player.totalEarnings, "USD", locale, true) : "—"}
          </b>
          {action}
        </div>
      </div>
    </Link>
  );
};
