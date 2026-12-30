"use client";

import { visibleInLocale } from "@/entities/post";
import { RemoteImage } from "@/components/ui/remote-image";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { StreamDetail, StreamRelated } from "@/types/api";
import { Avatar } from "@/components/ui/avatar";
import { GlassPill } from "@/components/ui/glass-pill";
import { pill } from "@/components/ui/pill";
import { Tile } from "@/components/ui/tile";
import { PostCard } from "@/widgets/posts-feed";
import { useOpenPost } from "@/features/open-post";
import { PlayerRow } from "@/entities/player";
import { SubscribePlayerButton, SubscribeStreamButton } from "@/features/subscribe";
import { LiveRow } from "@/components/streams/live-row";
import { StreamEmbed } from "@/components/streams/stream-embed";
import { useNow } from "@/shared/lib";
import { PLATFORM_NAME, liveDuration, localeStreamsFirst, localName, platformLabel, platformUrl, slugGradient } from "@/lib/derive";
import { formatDateRange, formatMoney } from "@/lib/format";
import { FOCUS_RING, PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type FestivalRelated = Extract<StreamRelated, { festival: unknown }>;
type PlayerRelated = Extract<StreamRelated, { player: unknown }>;

const ALSO_LIVE_MAX = 4;

export function StreamView({ stream }: { stream: StreamDetail }) {
  const t = useTranslations("streams");
  const locale = useLocale();
  const now = useNow();

  const platform = PLATFORM_NAME[stream.platform];
  const duration = stream.isLive && now !== null ? liveDuration(stream.startedAt, now) : null;
  const alsoLive = localeStreamsFirst(stream.alsoLive, locale).slice(0, ALSO_LIVE_MAX);
  const related = stream.related;
  const posts = visibleInLocale(stream.posts, locale);
  const openPost = useOpenPost(`stream:${stream.slug}`, posts);

  const meta = [
    stream.channelName,
    duration && (duration.hours > 0 ? t("onAir", duration) : t("onAirMinutes", duration)),
    stream.lang?.toUpperCase(),
    t(`kindMeta.${stream.kind}`),
  ].filter(Boolean) as string[];

  return (
    <div className={cn(PAGE, "pb-16 pt-4 md:pt-6")}>
      <Link
        href="/streams"
        className="mb-3.5 inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
        {t("title")}
      </Link>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-7">
        <div className="min-w-0">
          <StreamEmbed stream={stream} name={stream.channelName} />
          <h1 className="mt-4 text-[22px] leading-[1.15] wrap-anywhere md:mt-5 md:text-[28px]">{stream.title ?? stream.channelName}</h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-13 text-muted-foreground">
            {meta.map((m, i) => (
              <span key={i} className="flex min-w-0 items-center gap-2.5 wrap-anywhere">
                {i > 0 && <span aria-hidden className="size-[3px] rounded-full bg-current opacity-60" />}
                {m}
              </span>
            ))}
          </div>

          <Tile className="mt-4 flex items-center gap-3.5 px-4 py-3.5 md:mt-[18px] md:px-[18px] md:py-4">
            <Avatar src={stream.avatarUrl ?? stream.player?.photoUrl} name={stream.channelName} className="size-12" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-15 font-semibold">{stream.channelName}</div>
              <div className="mt-0.5 truncate text-xs text-muted-foreground">
                {t(`channelKind.${stream.kind}`)} · {platformLabel(stream)}
              </div>
            </div>
            <a
              href={platformUrl(stream)}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(pill({ tone: "ghost", size: "sm" }), "hidden sm:inline-flex")}
            >
              {t("openOn", { platform })}
            </a>
            {!stream.player && <SubscribeStreamButton streamId={stream.id} />}
          </Tile>
          <a
            href={platformUrl(stream)}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(pill({ tone: "ghost", size: "sm" }), "mt-3 w-full sm:hidden")}
          >
            {t("openOn", { platform })}
          </a>
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          {related && "festival" in related && <SeriesCard related={related} locale={locale} />}
          {related && "player" in related && <PlayerCard related={related} locale={locale} />}
          {related && "festival" in related && related.players.length > 0 && (
            <Tile className="p-[18px]">
              <span className="eyebrow">{t("ourPlayers")}</span>
              <div className="mt-3 flex flex-col gap-2.5">
                {related.players.map((p) => (
                  <PlayerRow
                    key={p.id}
                    slug={p.slug}
                    name={localName(p, locale)}
                    photoUrl={p.photoUrl}
                    meta={[
                      p.flagEmoji,
                      p.totalEarnings != null && t("earnings", { amount: formatMoney(p.totalEarnings, "USD", locale, true) }),
                    ].filter(Boolean).join(" ")}
                  />
                ))}
              </div>
            </Tile>
          )}
          <Tile className="p-[18px]">
            <div className="flex items-baseline justify-between">
              <span className="eyebrow">{t("alsoLive")}</span>
              {alsoLive.length > 0 && <span className="text-xs text-muted-foreground">{alsoLive.length}</span>}
            </div>
            {alsoLive.length > 0 ? (
              <div className="mt-3 flex flex-col gap-3">
                {alsoLive.map((s) => (
                  <LiveRow key={s.slug} stream={s} />
                ))}
              </div>
            ) : (
              <p className="mt-2.5 text-sm text-muted-foreground">{t("noOtherLive")}</p>
            )}
            <Link href="/streams" className={cn(pill({ tone: "ghost", size: "sm" }), "mt-4")}>
              {t("allStreams")}
            </Link>
          </Tile>
        </aside>
      </div>

      {posts.length > 0 && (
        <section className="mt-10">
          <div className="mb-4 flex items-baseline gap-3.5">
            <h2 className="text-xl md:text-[22px]">{t(related && "festival" in related ? "seriesNews" : "playerNews")}</h2>
            <span className="eyebrow">{t("postsCount", { count: posts.length })}</span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post, i) => (
              <PostCard key={post.id} post={post} onExpand={() => openPost(i)} />
            ))}
          </div>
        </section>
      )}

    </div>
  );
}

function SeriesCard({ related, locale }: { related: FestivalRelated; locale: string }) {
  const t = useTranslations("streams");
  const tEvents = useTranslations("events");
  const f = related.festival;
  const name = localName(f, locale);
  const facts = [
    formatDateRange(f.startDate, f.endDate, locale),
    f.location ?? f.country,
    f.eventsCount > 0 && tEvents("eventsCount", { count: f.eventsCount }),
  ].filter(Boolean).join(" · ");

  return (
    <Link href={`/events/${f.slug}`} className={cn(FOCUS_RING, "group block rounded-tile")}>
      <Tile>
        <div className="relative h-[120px]" style={{ background: slugGradient(f.slug) }}>
          {f.coverUrl && <RemoteImage src={f.coverUrl} alt="" fill sizes="340px" className="object-cover" />}
          <div className="absolute inset-0 bg-[linear-gradient(transparent_30%,var(--color-surface))]" />
          <GlassPill className="absolute left-3 top-3 px-2.5 py-1 text-xs-plus">{t("series")}</GlassPill>
        </div>
        <div className="px-[18px] pb-[18px] pt-1">
          <div className="text-15 font-semibold leading-snug wrap-anywhere">{name}</div>
          {facts && <div className="mt-1 text-xs text-muted-foreground">{facts}</div>}
          <div className="mt-2.5 inline-flex items-center gap-1 text-13 font-semibold text-brand">
            {t("seriesLink")}
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </div>
        </div>
      </Tile>
    </Link>
  );
}

function PlayerCard({ related, locale }: { related: PlayerRelated; locale: string }) {
  const t = useTranslations("streams");
  const tPlayers = useTranslations("players");
  const p = related.player;
  const name = localName(p, locale);
  const meta = [
    [p.flagEmoji, p.country].filter(Boolean).join(" "),
    p.rank != null && tPlayers("rank", { rank: p.rank }),
  ].filter(Boolean).join(" · ");

  return (
    <Tile className="p-[18px]">
      <span className="eyebrow">{t("player")}</span>
      <Link href={`/players/${p.slug}`} className="mt-3 flex items-center gap-3 transition-opacity hover:opacity-85">
        <Avatar src={p.photoUrl} name={name} className="size-14" />
        <div className="min-w-0 leading-tight">
          <div className="truncate text-base font-semibold">{name}</div>
          {meta && <div className="mt-1 truncate text-xs text-muted-foreground">{meta}</div>}
          {p.totalEarnings != null && (
            <div className="num mt-1 text-sm text-brand">{t("earnings", { amount: formatMoney(p.totalEarnings, "USD", locale, true) })}</div>
          )}
        </div>
      </Link>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <SubscribePlayerButton playerId={p.id} />
        <Link href={`/players/${p.slug}`} className={pill({ tone: "ghost", size: "sm" })}>
          {t("playerLink")}
        </Link>
      </div>
    </Tile>
  );
}
