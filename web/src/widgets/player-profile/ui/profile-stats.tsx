"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import type { PlayerDetail } from "@/types/api";
import { usePlayerFollowers } from "@/entities/player";
import { formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

type ProfileStatsProps = {
  player: PlayerDetail;
  className: string;
};

type Stat = { value: string; label: string; accent?: boolean };

/** Posts, followers (live) and career earnings: «12 постов · 1,2K подписчиков · $3,4M». */
export const ProfileStats = ({ player, className }: ProfileStatsProps) => {
  const t = useTranslations("players");
  const locale = useLocale();
  const format = useFormatter();
  const followers = usePlayerFollowers(player, player.followersCount ?? 0);
  const posts = player.postsCount ?? player.posts.length;
  // career earnings: live (Hendon Mob) + online (results); the API derives totalOnline from the player's online results
  const total = (player.totalLive ?? 0) + (player.totalOnline ?? 0);

  const stats: Stat[] = [
    { value: String(posts), label: t("postsShort", { count: posts }) },
    { value: formatNumber(format, followers, { notation: "compact" }), label: t("followersShort", { count: followers }) },
    {
      value: total > 0 ? formatMoney(total, "USD", locale, true) : "—",
      label: t("earningsShort"),
      accent: true,
    },
  ];

  return (
    <div className={className}>
      {stats.map(({ value, label, accent }) => (
        <div key={label}>
          <span className={cn("num text-[17px] md:text-xl", accent && "text-brand")}>{value}</span>{" "}
          <span className="block text-xs text-muted-foreground md:inline md:text-sm">{label}</span>
        </div>
      ))}
    </div>
  );
};
