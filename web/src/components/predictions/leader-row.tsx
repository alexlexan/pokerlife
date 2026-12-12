"use client";

import { Coins } from "lucide-react";
import { useFormatter } from "next-intl";
import { UserAvatar, UserName } from "@/entities/user";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Leader } from "@/types/api";

/** One leaderboard line: rank (amber for the podium), avatar, name, points. `me` = the signed-in user's own line. */
export function LeaderRow({ leader, me = false }: { leader: Leader; me?: boolean }) {
  const format = useFormatter();
  const name = leader.name ?? "—";
  return (
    <li className={cn("flex items-center gap-3 rounded-2xl px-3 py-2.5", me && "border border-brand/40 bg-brand/10")}>
      <span className={cn("num w-9 shrink-0 text-center text-base text-muted-foreground", leader.rank <= 3 && "text-live", me && "text-brand")}>
        {leader.rank}
      </span>
      <UserAvatar src={leader.image} name={name} look={leader.look} size={36} />
      <UserName name={name} look={leader.look} className="flex-1 text-sm font-semibold" />
      <span className="flex shrink-0 items-center gap-1.5">
        <Coins className="size-4 text-live" />
        <span className="num text-base">{formatNumber(format, leader.points)}</span>
      </span>
    </li>
  );
}
