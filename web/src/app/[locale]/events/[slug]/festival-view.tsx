"use client";

import { useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { FestivalDetail, FestivalEvent } from "@/types/api";
import { Avatar } from "@/components/ui/avatar";
import { GlassPill } from "@/components/ui/glass-pill";
import { Tile } from "@/components/ui/tile";
import { UnderlineTabs } from "@/components/ui/underline-tabs";
import { Countdown } from "@/components/events/countdown";
import { PostCard } from "@/components/feed/post-card";
import { PostModal } from "@/components/feed/post-modal";
import {
  formatCount, formatDateRange, formatEventTime, formatMoney, groupEventsByDay, groupResultsByEvent, slugGradient,
} from "@/lib/derive";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Tab = "schedule" | "results" | "news";

const pick = (o: { nameEn: string; nameRu: string | null }, locale: string) => (locale === "ru" && o.nameRu) || o.nameEn;

export function FestivalView({ festival }: { festival: FestivalDetail }) {
  const t = useTranslations("events");
  const locale = useLocale();
  const hasResults = festival.results.length > 0;
  const hasNews = festival.posts.length > 0;
  const [tab, setTab] = useState<Tab>(festival.status === "FINISHED" && hasResults ? "results" : "schedule");
  const [openPost, setOpenPost] = useState<number | null>(null);

  const name = pick(festival, locale);
  const currency = festival.guaranteeCurrency ?? festival.events.find((e) => e.currency)?.currency ?? "USD";
  const place = [festival.venue, festival.location, festival.country].filter(Boolean).join(", ");
  const facts = (
    [
      [t("dates"), formatDateRange(festival.startDate, festival.endDate, locale)],
      [t("guarantee"), festival.guarantee != null ? formatMoney(festival.guarantee, currency, locale, true) : ""],
      [t("tournaments"), festival.events.length ? String(festival.events.length) : ""],
      [t("entries"), festival.entries != null ? formatCount(festival.entries, locale) : ""],
      [t("prizePool"), festival.prizePool != null ? formatMoney(festival.prizePool, currency, locale, true) : ""],
    ] as [string, string][]
  ).filter(([, value]) => value);

  const tabs = [
    { value: "schedule" as const, label: t("tabSchedule"), count: festival.events.length },
    ...(hasResults ? [{ value: "results" as const, label: t("tabResults"), count: festival.results.length }] : []),
    ...(hasNews ? [{ value: "news" as const, label: t("tabNews"), count: festival.posts.length }] : []),
  ];

  return (
    <div className={cn(PAGE, "pb-16 pt-4 md:pt-8")}>
      <Link
        href="/events"
        className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
        {t("title")}
      </Link>

      <Tile>
        <div className="relative h-[200px] md:h-[300px]" style={{ background: slugGradient(festival.slug) }}>
          {festival.coverUrl && (
            <Image src={festival.coverUrl} alt={name} fill priority sizes="(min-width: 1280px) 1200px, 100vw" unoptimized className="object-cover" />
          )}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_30%,rgb(10_9_16/0.7))]" />
          <GlassPill
            className={cn(
              "absolute left-4 top-4 px-2.5 py-1 text-[11px]",
              festival.status === "ONGOING" && "border-transparent bg-live text-live-foreground",
            )}
          >
            {t(`status.${festival.status}`)}
          </GlassPill>
        </div>
        <div className="grid gap-6 p-5 md:grid-cols-[1fr_auto] md:p-8">
          <div className="min-w-0">
            {(festival.series || place) && (
              <span className="eyebrow block">{[festival.series, place].filter(Boolean).join(" · ")}</span>
            )}
            <h1 className="mt-2 text-[28px] leading-tight md:text-[40px]">{name}</h1>
            {facts.length > 0 && (
              <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-4">
                {facts.map(([label, value]) => (
                  <div key={label}>
                    <dt className="eyebrow tracking-[0.1em]">{label}</dt>
                    <dd className="num mt-1 text-lg md:text-xl">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {festival.sourceUrl && (
              <a
                href={festival.sourceUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
              >
                {t("site")}
                <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
          {festival.status === "UPCOMING" && festival.startDate && (
            <div className="md:self-end">
              <div className="eyebrow mb-2 tracking-[0.1em]">{t("startsIn")}</div>
              <Countdown target={festival.startDate} />
            </div>
          )}
        </div>
      </Tile>

      {tabs.length > 1 && <UnderlineTabs className="mt-6 md:mt-7" value={tab} onChange={setTab} items={tabs} />}

      <div className="pt-5">
        {tab === "schedule" && <Schedule events={festival.events} currency={currency} locale={locale} />}
        {tab === "results" && hasResults && <Results festival={festival} locale={locale} />}
        {tab === "news" && hasNews && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {festival.posts.map((post, i) => (
              <PostCard key={post.id} post={post} onExpand={() => setOpenPost(i)} />
            ))}
          </div>
        )}
      </div>

      {openPost !== null && festival.posts[openPost] && (
        <PostModal
          post={festival.posts[openPost]}
          onClose={() => setOpenPost(null)}
          onPrev={openPost > 0 ? () => setOpenPost(openPost - 1) : undefined}
          onNext={openPost < festival.posts.length - 1 ? () => setOpenPost(openPost + 1) : undefined}
        />
      )}
    </div>
  );
}

function dayLabel(key: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", {
    weekday: "long", day: "numeric", month: "long", timeZone: "UTC",
  }).format(new Date(`${key}T00:00:00Z`));
}

function Schedule({ events, currency, locale }: { events: FestivalEvent[]; currency: string; locale: string }) {
  const t = useTranslations("events");
  if (events.length === 0) return <p className="py-16 text-center text-muted-foreground">{t("noSchedule")}</p>;

  return (
    <div className="space-y-6">
      {groupEventsByDay(events).map((day) => (
        <section key={day.key || "tbd"}>
          {day.key && <h2 className="mb-2.5 text-base capitalize md:text-lg">{dayLabel(day.key, locale)}</h2>}
          <Tile>
            <ul className="divide-y divide-ink/7">
              {day.items.map((e) => {
                const cur = e.currency ?? currency;
                const time = formatEventTime(e.startDate);
                const sub = [e.gameType, e.flight && `${t("flight")} ${e.flight}`, e.reEntry != null && (e.reEntry ? t("reEntry") : t("noReEntry"))]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <li key={e.id} className="grid grid-cols-[52px_1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-3 md:grid-cols-[64px_1fr_120px_130px] md:gap-x-4 md:px-5">
                    <span className="num text-sm text-muted-foreground">{time || "—"}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold md:text-[15px]">{pick(e, locale)}</div>
                      {sub && <div className="mt-0.5 truncate text-[13px] text-muted-foreground">{sub}</div>}
                    </div>
                    <div className="text-right md:text-left">
                      <span className="eyebrow hidden md:block">{t("buyIn")}</span>
                      <b className="num text-sm">{e.buyIn != null ? formatMoney(e.buyIn, cur, locale, e.buyIn >= 10000) : "—"}</b>
                    </div>
                    <div className="col-start-2 md:col-start-auto md:text-right">
                      <span className="eyebrow hidden md:block">{t("guarantee")}</span>
                      <b className={cn("num text-sm", e.guarantee != null && "text-brand")}>
                        {e.guarantee != null ? (
                          <>
                            <span className="text-muted-foreground md:hidden">GTD </span>
                            {formatMoney(e.guarantee, cur, locale, true)}
                          </>
                        ) : (
                          "—"
                        )}
                      </b>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Tile>
        </section>
      ))}
    </div>
  );
}

function Results({ festival, locale }: { festival: FestivalDetail; locale: string }) {
  const t = useTranslations("events");
  const groups = groupResultsByEvent(festival.results, festival.events.map((e) => e.id));
  const byId = new Map(festival.events.map((e) => [e.id, e]));

  return (
    <div className="space-y-6">
      {groups.map(({ eventId, items }) => {
        const event = byId.get(eventId)!;
        return (
          <section key={eventId}>
            <h2 className="mb-2.5 text-base md:text-lg">{pick(event, locale)}</h2>
            <Tile>
              <ul className="divide-y divide-ink/7">
                {items.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 px-4 py-2.5 md:px-5">
                    <span className="num w-8 text-sm text-muted-foreground" aria-label={t("place")}>{r.position ?? "—"}</span>
                    <Link href={`/players/${r.player.slug}`} className="flex min-w-0 flex-1 items-center gap-2.5 hover:underline">
                      <Avatar src={r.player.photoUrl} name={pick(r.player, locale)} className="size-8" />
                      <span className="truncate text-sm font-semibold">
                        {r.player.flagEmoji && <span className="mr-1.5">{r.player.flagEmoji}</span>}
                        {pick(r.player, locale)}
                      </span>
                    </Link>
                    <b className="num text-sm">
                      {r.prize != null ? formatMoney(r.prize, r.currency ?? event.currency ?? "USD", locale) : "—"}
                    </b>
                  </li>
                ))}
              </ul>
            </Tile>
          </section>
        );
      })}
    </div>
  );
}
