"use client";

import { useQuery } from "@tanstack/react-query";
import { Coins } from "lucide-react";
import { useSession } from "next-auth/react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LeaderRow } from "@/components/predictions/leader-row";
import { Tile } from "@/components/ui/tile";
import { useMyPoints } from "@/entities/points";
import { NO_LOOK, UserAvatar, UserName, useMyProfile } from "@/entities/user";
import { formatNumber } from "@/lib/format";
import { leaderboardQuery } from "@/lib/queries";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { Leader } from "@/types/api";

/** /predictions/leaderboard: the podium (2–1–3), ranks 4–50, and the signed-in user's own line when below the table. */
export function LeaderboardView() {
  const t = useTranslations("predictions");
  const { data } = useQuery(leaderboardQuery());
  const { data: me } = useMyPoints();
  const { data: session } = useSession();
  const { data: profile } = useMyProfile();
  const leaders = data?.leaders ?? [];
  const podium = leaders.length >= 3 ? [leaders[1], leaders[0], leaders[2]] : leaders.slice(0, 3);
  const rest = leaders.slice(3);
  const pinMe = me?.rank != null && me.rank > leaders.length;

  return (
    <div className={cn(PAGE, "max-w-[960px] pb-16 pt-6 md:pt-11")}>
      <div className="text-center">
        <Link href="/predictions" className="eyebrow hover:text-foreground">
          {t("title")}
        </Link>
        <h1 className="mt-3 text-[32px] leading-none md:text-[52px]">{t("leaderboardTitle")}</h1>
        <p className="mx-auto mt-3 max-w-md text-15 leading-relaxed text-muted-foreground">{t("pointsNote")}</p>
      </div>

      {leaders.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">{t("empty")}</p>
      ) : (
        <div className="mt-8 grid grid-cols-3 items-end gap-2 md:gap-4">
          {podium.map((l) => (
            <PodiumTile key={l.rank} leader={l} />
          ))}
        </div>
      )}

      {(rest.length > 0 || pinMe) && (
        <Tile className="mt-4 p-2 md:p-3">
          <ul className="flex flex-col">
            {rest.map((l) => (
              <LeaderRow key={l.rank} leader={l} />
            ))}
            {pinMe && me?.rank != null && (
              <LeaderRow leader={{ rank: me.rank, name: t("you"), image: profile?.image ?? session?.user?.image ?? null, look: profile?.look ?? NO_LOOK, points: me.points }} me />
            )}
          </ul>
        </Tile>
      )}
    </div>
  );
}

function PodiumTile({ leader }: { leader: Leader }) {
  const format = useFormatter();
  const first = leader.rank === 1;
  const name = leader.name ?? "—";
  const ring = !leader.look.frame && "ring-2 ring-live/70";
  return (
    <Tile
      className={cn(
        "flex min-w-0 flex-col items-center gap-1.5 px-2 py-5 text-center md:px-4",
        first && "bg-linear-to-b from-live/14 to-surface pb-7 md:py-8",
      )}
    >
      {/* one picture per breakpoint: a frame is drawn at a fixed px size; the amber ring only around a bare avatar */}
      <UserAvatar src={leader.image} name={name} look={leader.look} size={first ? 64 : 56} className={cn("md:hidden", ring)} />
      <UserAvatar src={leader.image} name={name} look={leader.look} size={first ? 96 : 80} className={cn("hidden md:grid", ring)} />
      <span className="num mt-2 text-sm text-live">#{leader.rank}</span>
      <UserName name={name} look={leader.look} className="w-full justify-center text-sm font-semibold md:text-base" />
      <span className="flex items-center gap-1.5">
        <Coins className="size-4 text-live md:size-5" />
        <span className={cn("num text-lg md:text-2xl", first && "md:text-[30px]")}>{formatNumber(format, leader.points)}</span>
      </span>
    </Tile>
  );
}
