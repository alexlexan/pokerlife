"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useSubscriptions } from "@/hooks/use-subscription";
import { usePlayers } from "@/hooks/use-players";
import { useFestivals } from "@/hooks/use-festivals";
import { useStreams } from "@/hooks/use-streams";
import { Tile } from "@/components/ui/tile";
import { PlayerRow } from "@/components/players/player-row";
import { EventRow } from "@/components/events/event-row";
import { formatMoney, livePlayerSlugs, rankByEarnings } from "@/lib/derive";

export function HomeSidebar() {
  const t = useTranslations("home");
  const tp = useTranslations("players");
  const locale = useLocale();
  const { data: subs } = useSubscriptions();
  const { data: players } = usePlayers();
  const { data: festivals } = useFestivals("UPCOMING");
  const { data: streams } = useStreams();

  const live = livePlayerSlugs(streams ?? []);
  const top = rankByEarnings(players ?? []).slice(0, 3);
  const upcoming = [...(festivals ?? [])]
    .filter((f) => f.startDate)
    .sort((a, b) => Date.parse(a.startDate!) - Date.parse(b.startDate!))
    .slice(0, 3);
  const followed = (subs ?? []).filter((s) => s.player).slice(0, 5);
  const byName = (p: { nameEn: string; nameRu: string | null }) => (locale === "ru" && p.nameRu) || p.nameEn;

  return (
    <>
      {followed.length > 0 && (
        <Tile className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <span className="eyebrow">{t("subscriptions")}</span>
          </div>
          <div className="flex flex-col gap-3.5">
            {followed.map(({ id, player }) => (
              <PlayerRow
                key={id}
                slug={player!.slug}
                name={byName(player!)}
                photoUrl={player!.photoUrl}
                live={live.has(player!.slug)}
                meta={live.has(player!.slug) ? tp("nowLive") : undefined}
              />
            ))}
          </div>
        </Tile>
      )}

      {top.length > 0 && (
        <Tile className="p-5">
          <span className="eyebrow">{t("topEarners")}</span>
          <div className="mt-4 flex flex-col gap-3 text-sm">
            {top.map((p, i) => (
              <Link key={p.id} href={`/players/${p.slug}`} className="flex items-center gap-3 hover:opacity-80">
                <span className={i === 0 ? "num w-6 text-base text-brand" : "num w-6 text-base text-muted-foreground"}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="truncate font-semibold">{byName(p)}</span>
                {p.totalLive != null && (
                  <span className="num ml-auto text-sm">{formatMoney(p.totalLive, "USD", locale, true)}</span>
                )}
              </Link>
            ))}
          </div>
        </Tile>
      )}

      {upcoming.length > 0 && (
        <Tile className="p-5">
          <div className="flex items-center justify-between">
            <span className="eyebrow">{t("calendar")}</span>
            <Link href="/events" className="text-xs font-semibold text-brand">
              {t("all")}
            </Link>
          </div>
          <div className="mt-4 flex flex-col gap-3.5">
            {upcoming.map((f) => (
              <EventRow key={f.id} festival={f} locale={locale} />
            ))}
          </div>
        </Tile>
      )}
    </>
  );
}
