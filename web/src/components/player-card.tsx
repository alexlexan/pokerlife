import Image from "next/image";
import { Link } from "@/i18n/navigation";
import type { Player } from "@/types/api";
import { cn } from "@/lib/utils";

interface PlayerCardProps {
  player: Player;
  locale: string;
}

export function PlayerCard({ player, locale }: PlayerCardProps) {
  const name = locale === "ru" && player.nameRu ? player.nameRu : player.nameEn;
  const earnings = player.totalLive
    ? new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(player.totalLive)
    : null;

  return (
    <Link
      href={`/players/${player.slug}`}
      className="group rounded-xl border bg-card p-4 flex flex-col items-center gap-3 hover:border-primary/50 transition-all hover:shadow-sm"
    >
      {/* Avatar */}
      <div className="relative w-16 h-16 rounded-full overflow-hidden bg-muted shrink-0">
        {player.photoUrl ? (
          <Image
            src={player.photoUrl}
            alt={name}
            fill
            className="object-cover"
            sizes="64px"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-2xl font-bold text-muted-foreground">
            {name[0]}
          </div>
        )}
      </div>

      {/* Name */}
      <div className="text-center">
        <p className="font-semibold text-sm group-hover:text-primary transition-colors">
          {player.flagEmoji && <span className="mr-1">{player.flagEmoji}</span>}
          {name}
        </p>
        {player.country && (
          <p className="text-xs text-muted-foreground mt-0.5">{player.country}</p>
        )}
      </div>

      {/* Earnings */}
      {earnings && (
        <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
          {earnings}
        </div>
      )}

      {/* Social icons */}
      <div className={cn("flex gap-2", !player.tgChannel && !player.twitchChannel && "hidden")}>
        {player.tgChannel && (
          <span className="text-xs text-muted-foreground">TG</span>
        )}
        {player.twitchChannel && (
          <span className="text-xs text-muted-foreground">Twitch</span>
        )}
      </div>
    </Link>
  );
}
