"use client";

import { use, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { usePlayer, usePlayers } from "@/hooks/use-players";
import { Tile } from "@/components/ui/tile";
import { StatTile } from "@/components/ui/stat-tile";
import { LiveBadge } from "@/components/ui/live-badge";
import { GlassPill } from "@/components/ui/glass-pill";
import { SubscribeButton } from "@/components/players/subscribe-button";
import { ResultRow } from "@/components/players/result-row";
import { EarningsChart } from "@/components/players/earnings-chart";
import { bestResult, finalTables, formatMoney, postTitleAndExcerpt, rankByEarnings, slugGradient } from "@/lib/derive";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

const RESULTS_PREVIEW = 10;

export default function PlayerPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const locale = useLocale();
  const t = useTranslations("players");
  const { data: player, isLoading } = usePlayer(slug);
  const { data: players } = usePlayers();
  const [showAll, setShowAll] = useState(false);

  if (isLoading) return <PlayerSkeleton />;
  if (!player) return <div className={cn(PAGE, "py-16 text-center text-muted-foreground")}>{t("notFound")}</div>;

  const name = (locale === "ru" && player.nameRu) || player.nameEn;
  const bio = (locale === "ru" && player.bioRu) || player.bio;
  const rank = rankByEarnings(players ?? []).findIndex((p) => p.slug === player.slug) + 1;
  const best = bestResult(player.results);
  const liveStream = player.streams.find((s) => s.isLive);
  const results = [...player.results].sort((a, b) => (b.date ? Date.parse(b.date) : 0) - (a.date ? Date.parse(a.date) : 0));
  const visible = showAll ? results : results.slice(0, RESULTS_PREVIEW);
  const latest = player.posts[0];
  const latestText = latest ? postTitleAndExcerpt(latest.text) : null;
  const place = [player.country, player.city].filter(Boolean).join(" · ");
  const eyebrow = [place && `${player.flagEmoji ?? ""} ${place}`.trim(), rank > 0 && t("rank", { rank })]
    .filter(Boolean)
    .join(" · ");

  const links = [
    player.tgChannel && { label: "Telegram", href: `https://t.me/${player.tgChannel}` },
    player.twitchChannel && { label: "Twitch", href: `https://twitch.tv/${player.twitchChannel}` },
    player.youtubeChannel && { label: "YouTube", href: player.youtubeChannel },
    player.hendonmobId && {
      label: "HendonMob",
      href: `https://pokerdb.thehendonmob.com/player.php?a=p&n=${player.hendonmobId}`,
    },
  ].filter(Boolean) as { label: string; href: string }[];

  return (
    <div className={cn(PAGE, "pb-16 pt-4 md:pt-6")}>
      {/* Cover */}
      <Tile className="grid md:h-[340px] md:grid-cols-[1fr_440px]">
        <div className="relative h-[300px] md:order-2 md:h-auto">
          {player.photoUrl ? (
            <Image src={player.photoUrl} alt={name} fill sizes="(min-width: 768px) 440px, 100vw" unoptimized className="object-cover" />
          ) : (
            <div className="absolute inset-0" style={{ background: slugGradient(player.slug) }} />
          )}
          <div className="absolute inset-0 bg-[linear-gradient(0deg,var(--surface),transparent_55%)] md:bg-[linear-gradient(90deg,var(--surface)_0%,transparent_35%),linear-gradient(0deg,rgb(10_9_16/0.7),transparent_45%)]" />
          {liveStream && (
            <div className="absolute inset-x-4 bottom-4 flex items-center gap-2 md:inset-x-5 md:bottom-5">
              <LiveBadge />
              {liveStream.title && <GlassPill className="truncate">{liveStream.title}</GlassPill>}
            </div>
          )}
        </div>
        <div className="flex flex-col px-5 pb-6 md:order-1 md:px-[34px] md:py-[30px]">
          <Link href="/players" className="hidden text-[13px] text-muted-foreground hover:text-foreground md:block">
            {t("back")}
          </Link>
          <div className="md:mt-auto">
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            <h1 className="mb-3.5 mt-2 text-[32px] leading-none md:mt-3 md:text-[54px]">{name}</h1>
            {bio && <p className="line-clamp-3 max-w-[460px] text-[15px] leading-relaxed text-muted-foreground">{bio}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <SubscribeButton playerId={player.id} variant="solid" />
              {player.followersCount != null && (
                <span className="text-[13px] text-muted-foreground">{t("followers", { count: player.followersCount })}</span>
              )}
              {links.map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center rounded-full border border-ink/14 px-3.5 text-[13px] font-semibold transition-colors hover:border-ink/30"
                >
                  {l.label}
                </a>
              ))}
            </div>
          </div>
        </div>
      </Tile>

      {/* Stats */}
      <div className="mt-3 grid grid-cols-2 gap-2.5 md:mt-4 md:grid-cols-4 md:gap-4">
        <StatTile
          tone="accent"
          label={t("earnings")}
          value={player.totalLive != null ? formatMoney(player.totalLive, "USD", locale) : "—"}
          sub={rank > 0 ? t("rank", { rank }) : undefined}
        />
        <StatTile
          label={t("best")}
          value={best?.prize != null ? formatMoney(best.prize, best.currency ?? "USD", locale) : "—"}
          sub={best?.tournamentName ?? undefined}
        />
        <StatTile
          className="hidden md:flex"
          label={t("cashes")}
          value={String(player.results.length)}
          sub={player.titles != null ? t("finalsSub", { count: finalTables(player.results) }) : undefined}
        />
        {player.titles != null ? (
          <StatTile className="hidden md:flex" label={t("titles")} value={String(player.titles)} />
        ) : (
          <StatTile className="hidden md:flex" label={t("finals")} value={String(finalTables(player.results))} />
        )}
      </div>

      <div className="mt-3 grid gap-4 md:mt-4 lg:grid-cols-12 lg:items-start">
        {results.length > 0 && (
          <Tile className="lg:col-span-8">
            <div className="flex items-center justify-between px-4 pb-2 pt-4 md:px-5 md:pb-3 md:pt-5">
              <h2 className="text-[17px] md:text-[22px]">{t("results")}</h2>
              <span className="text-xs text-muted-foreground">{t("cashes")}: {results.length}</span>
            </div>
            <div className="hidden grid-cols-[120px_1fr_70px_140px] gap-4 border-b border-ink/7 px-5 py-2 md:grid">
              {(["date", "tournament", "place", "prize"] as const).map((k, i) => (
                <span key={k} className={cn("eyebrow tracking-[0.12em]", i === 2 && "text-center", i === 3 && "text-right")}>
                  {t(k)}
                </span>
              ))}
            </div>
            {visible.map((r) => (
              <ResultRow key={r.id} result={r} locale={locale} />
            ))}
            {results.length > RESULTS_PREVIEW && !showAll && (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="w-full cursor-pointer py-4 text-center text-[13px] font-semibold text-brand"
              >
                {t("showAll", { count: results.length })}
              </button>
            )}
          </Tile>
        )}

        <div className="flex flex-col gap-4 lg:col-span-4">
          {results.length > 0 && (
            <Tile className="p-5">
              <EarningsChart results={player.results} locale={locale} label={t("byYear")} />
            </Tile>
          )}
          {latest && latestText && (
            <Tile className="p-5">
              <span className="eyebrow">{t("lastPost")}</span>
              {latestText.title && <h3 className="mb-2 mt-3 text-[17px] leading-tight">{latestText.title}</h3>}
              {latestText.excerpt && (
                <p className="line-clamp-3 text-[13px] leading-relaxed text-muted-foreground">{latestText.excerpt}</p>
              )}
            </Tile>
          )}
        </div>
      </div>
    </div>
  );
}

function PlayerSkeleton() {
  return (
    <div className={cn(PAGE, "pb-16 pt-4 md:pt-6")}>
      <div className="h-[460px] animate-pulse rounded-[22px] bg-surface-2 md:h-[340px]" />
      <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[104px] animate-pulse rounded-[22px] bg-surface-2" />
        ))}
      </div>
    </div>
  );
}
