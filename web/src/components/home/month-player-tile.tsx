import { RemoteImage } from "@/components/ui/remote-image";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { MonthPlayer } from "@/types/api";
import { Tile } from "@/components/ui/tile";
import { GlassPill } from "@/components/ui/glass-pill";
import { localName, shortSeriesName, slugGradient } from "@/lib/derive";
import { formatMoney } from "@/lib/format";
import { monthTileLabels } from "@/lib/month-player";
import { cn } from "@/lib/utils";
import { FOCUS_RING } from "@/lib/ui";

const MEDAL: Record<number, string> = { 1: "🏆", 2: "🥈", 3: "🥉" };

/**
 * «Игрок месяца»: full-bleed photo, the data month's live earnings big (this month, else the previous one — see
 * `period`). Nobody cashed in either (`period: "allTime"`) → the all-time leader with career earnings.
 */
export function MonthPlayerTile({ player, locale }: { player: MonthPlayer; locale: string }) {
  const t = useTranslations("home.monthTile");
  const format = useFormatter();
  const name = localName(player, locale);
  const { pill, month } = monthTileLabels(player, t, format);
  const ofMonth = month !== null && player.monthEarnings != null;
  const amount = ofMonth ? player.monthEarnings : player.totalLive;
  const best = player.monthBest;
  const bestName = best && (best.seriesName ? shortSeriesName(best.seriesName) : best.tournament);
  const line = ofMonth
    ? [
        t("forMonth", { month }),
        player.monthCashes > 0 && t("cashes", { count: player.monthCashes }),
        bestName && `${(best.position && MEDAL[best.position]) || (best.position ? `#${best.position}` : "🏆")} ${bestName}`,
      ].filter(Boolean).join(" · ")
    : t("career");
  const place = [player.flagEmoji, player.country].filter(Boolean).join(" ");

  return (
    <Link href={`/players/${player.slug}`} className={cn(FOCUS_RING, "group block h-full rounded-tile")}>
    <Tile
      className="h-full border-0 text-white transition-transform motion-safe:group-hover:-translate-y-[3px]"
      style={player.photoUrl ? undefined : { background: slugGradient(player.slug) }}
    >
      {player.photoUrl && (
        <RemoteImage src={player.photoUrl} alt="" fill sizes="(min-width: 1024px) 400px, (min-width: 768px) 50vw, 100vw" className="object-cover object-top" />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(10_9_16/0.92)_0%,rgb(10_9_16/0.7)_48%,rgb(10_9_16/0)_80%)]" />
      <GlassPill className="absolute left-4 top-3.5 gap-1.5 px-2.5 py-1 text-xs-plus">
        <span aria-hidden>👑</span>
        {pill}
      </GlassPill>
      <div className="absolute bottom-4 left-[18px] right-4 max-w-[260px]">
        <h3 className="line-clamp-2 text-lg leading-[1.1] group-hover:underline md:text-xl">{name}</h3>
        {place && <div className="mt-0.5 truncate text-xs text-white/75">{place}</div>}
        {amount != null && (
          <div className="num mt-2.5 text-[26px] leading-none text-brand md:text-[30px]">{formatMoney(amount, "USD", locale, true)}</div>
        )}
        {line && <div className="mt-1 truncate text-xs-plus text-white/70">{line}</div>}
      </div>
    </Tile>
    </Link>
  );
}
