"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { FestivalDetail, FestivalEvent, FestivalResult } from "@/types/api";
import { Avatar } from "@/components/ui/avatar";
import { Chip } from "@/components/ui/chip";
import { pill } from "@/components/ui/pill";
import { GlassPill } from "@/components/ui/glass-pill";
import { Tile } from "@/components/ui/tile";
import { UnderlineTabs } from "@/components/ui/underline-tabs";
import { Countdown } from "@/components/events/countdown";
import { PostCard } from "@/components/feed/post-card";
import { PostModal } from "@/components/feed/post-modal";
import { useEventResults } from "@/hooks/use-festivals";
import {
  eventBaseName, eventFlight, formatCount, formatDateRange, formatEventTime, formatMoney, groupEventsByDay, groupResultsByEvent, mainEventIds,
  slugGradient, utcOffsetLabel,
} from "@/lib/derive";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Tab = "schedule" | "results" | "news";
type Filter = "all" | "main" | string; // string = a game type
/** Days shown before «Show all» on a long schedule. */
const COLLAPSED_DAYS = 4;
const COLLAPSE_FROM = 20;

const pick = (o: { nameEn: string; nameRu: string | null }, locale: string) => (locale === "ru" && o.nameRu) || o.nameEn;
/** Tournament name for display: without the day/flight tail that sources glue to it. */
const eventName = (e: FestivalEvent, locale: string) => eventBaseName(pick(e, locale));
const intlLocale = (locale: string) => (locale === "ru" ? "ru-RU" : "en-US");

export function FestivalView({ festival }: { festival: FestivalDetail }) {
  const t = useTranslations("events");
  const locale = useLocale();
  const tz = festival.timezone ?? "UTC";
  const hasResults = festival.results.length > 0;
  const hasNews = festival.posts.length > 0;
  const [tab, setTab] = useState<Tab>(festival.status === "FINISHED" && hasResults ? "results" : "schedule");
  const [openPost, setOpenPost] = useState<number | null>(null);

  const name = pick(festival, locale);
  const currency = festival.guaranteeCurrency ?? festival.events.find((e) => e.currency)?.currency ?? "USD";
  const place = [festival.venue, festival.location, festival.country].filter(Boolean).join(" · ");
  // A highlight only means something while it picks out a minority of the schedule.
  const allMain = useMemo(() => mainEventIds(festival.events), [festival.events]);
  const mainIds = allMain.size * 2 <= festival.events.length ? allMain : new Set<string>();

  const buyIns = festival.events.map((e) => e.buyIn).filter((b): b is number => b != null);
  const buyInRange = buyIns.length
    ? Math.min(...buyIns) === Math.max(...buyIns)
      ? formatMoney(Math.min(...buyIns), currency, locale)
      : `${formatMoney(Math.min(...buyIns), currency, locale)}–${formatMoney(Math.max(...buyIns), currency, locale).replace(/^[^\d]+/, "")}`
    : "";
  const facts = (
    [
      [t("dates"), formatDateRange(festival.startDate, festival.endDate, locale), false],
      [t("guarantee"), festival.guarantee != null ? formatMoney(festival.guarantee, currency, locale, true) : "", true],
      [t("tournaments"), festival.events.length ? String(festival.events.length) : "", false],
      [t("buyIns"), buyInRange, false],
      [t("entries"), festival.entries != null ? formatCount(festival.entries, locale) : "", false],
      [t("prizePool"), festival.prizePool != null ? formatMoney(festival.prizePool, "USD", locale, true) : "", true],
    ] as [string, string, boolean][]
  ).filter(([, value]) => value);

  const tabs = [
    { value: "schedule" as const, label: t("tabSchedule"), count: festival.events.length },
    ...(hasResults ? [{ value: "results" as const, label: t("tabResults"), count: new Set(festival.results.map((r) => r.eventId)).size }] : []),
    ...(hasNews ? [{ value: "news" as const, label: t("tabNews"), count: festival.posts.length }] : []),
  ];

  const openPostAt = (i: number) => setOpenPost(i);

  return (
    <div className={cn(PAGE, "pb-16 pt-4 md:pt-7")}>
      <Link
        href="/events"
        className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
        {t("title")}
      </Link>

      {/* Hero: photo left, facts right (stacked on mobile) */}
      <Tile className="grid md:min-h-[360px] md:grid-cols-[1.15fr_1fr]">
        <div className="relative h-[200px] md:h-auto" style={{ background: slugGradient(festival.slug) }}>
          {festival.coverUrl && (
            <Image src={festival.coverUrl} alt={name} fill preload sizes="(min-width: 768px) 640px, 100vw" className="object-cover" />
          )}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,var(--color-surface))] md:bg-[linear-gradient(90deg,transparent_50%,var(--color-surface))]" />
          <GlassPill
            className={cn(
              "absolute left-4 top-4 px-2.5 py-1 text-[11px] md:left-5 md:top-5",
              festival.status === "ONGOING" && "border-transparent bg-live text-live-foreground",
            )}
          >
            {t(`status.${festival.status}`)}
          </GlassPill>
        </div>

        <div className="flex min-w-0 flex-col p-5 md:px-8 md:py-7">
          {(festival.series || place) && (
            <span className="eyebrow block">{[festival.series, place].filter(Boolean).join(" · ")}</span>
          )}
          <h1 className="mt-2 text-[26px] leading-[1.06] md:text-[36px]">{name}</h1>
          {facts.length > 0 && (
            <dl className="mt-5 flex flex-wrap gap-x-7 gap-y-4">
              {facts.map(([label, value, accent]) => (
                <div key={label}>
                  <dt className="eyebrow tracking-[0.1em]">{label}</dt>
                  <dd className={cn("num mt-1.5 text-lg md:text-[22px]", accent && "text-brand")}>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="mt-6 flex flex-wrap items-end justify-between gap-4 md:mt-auto md:pt-6">
            {festival.status === "UPCOMING" && festival.startDate ? (
              <div>
                <div className="eyebrow mb-2 tracking-[0.1em]">{t("startsIn")}</div>
                <Countdown target={festival.startDate} />
              </div>
            ) : (
              <span />
            )}
            {festival.sourceUrl && (
              <a
                href={festival.sourceUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className={pill({ tone: "ghost", size: "sm" })}
              >
                {t("site")}
                <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
        </div>
      </Tile>

      {tabs.length > 1 && <UnderlineTabs className="mt-6 md:mt-8 md:justify-start" value={tab} onChange={setTab} items={tabs} />}

      <div className="pt-5">
        {tab === "schedule" && (
          <div className="grid items-start gap-8 lg:grid-cols-[1fr_340px]">
            <Schedule events={festival.events} upcoming={festival.status === "UPCOMING"} mainIds={mainIds} currency={currency} locale={locale} tz={tz} />
            <aside className="flex flex-col gap-4">
              <MainEvents events={festival.events.filter((e) => allMain.has(e.id))} currency={currency} locale={locale} tz={tz} />
              <Tile className="p-5">
                <span className="eyebrow">{t("venue")}</span>
                <div className="mt-2.5 text-[15px] font-semibold">{festival.venue ?? [festival.location, festival.country].filter(Boolean).join(", ")}</div>
                <div className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                  {festival.venue && [festival.location, festival.country].filter(Boolean).join(", ")}
                  {festival.timezone && (
                    <>
                      {festival.venue && <br />}
                      {t("localTime", { offset: utcOffsetLabel(festival.timezone) })}
                    </>
                  )}
                </div>
              </Tile>
              {hasNews && <PostCard post={festival.posts[0]} onExpand={() => openPostAt(0)} />}
            </aside>
          </div>
        )}
        {tab === "results" && hasResults && <Results festival={festival} locale={locale} tz={tz} />}
        {tab === "news" && hasNews && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {festival.posts.map((post, i) => (
              <PostCard key={post.id} post={post} onExpand={() => openPostAt(i)} />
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
  return new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(`${key}T00:00:00Z`));
}

function shortDate(iso: string | null, tz: string, locale: string): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", timeZone: tz }).format(new Date(iso));
}

function Schedule({
  events, upcoming, mainIds, currency, locale, tz,
}: { events: FestivalEvent[]; upcoming: boolean; mainIds: Set<string>; currency: string; locale: string; tz: string }) {
  const t = useTranslations("events");
  const [filter, setFilter] = useState<Filter>("all");
  const [expanded, setExpanded] = useState(false);
  if (events.length === 0) return <p className="py-16 text-center text-muted-foreground">{t(upcoming ? "noSchedule" : "noScheduleYet")}</p>;

  const games = [...new Set(events.map((e) => e.gameType).filter((g): g is string => !!g))];
  const shown = events.filter((e) => (filter === "all" ? true : filter === "main" ? mainIds.has(e.id) : e.gameType === filter));
  const days = groupEventsByDay(shown, tz);
  const collapsed = !expanded && filter === "all" && events.length >= COLLAPSE_FROM && days.length > COLLAPSED_DAYS;

  return (
    <div className="min-w-0">
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>{t("filterAll")}</Chip>
        {mainIds.size > 0 && <Chip active={filter === "main"} onClick={() => setFilter("main")}>{t("filterMain")}</Chip>}
        {games.length > 1 && games.map((g) => (
          <Chip key={g} active={filter === g} onClick={() => setFilter(g)}>{g}</Chip>
        ))}
      </div>

      {(collapsed ? days.slice(0, COLLAPSED_DAYS) : days).map((day) => (
        <section key={day.key || "tbd"}>
          <div className="mb-3 mt-7 flex items-baseline gap-3.5 after:h-px after:flex-1 after:bg-ink/9">
            <h2 className="text-lg first-letter:uppercase md:text-xl">{day.key ? dayLabel(day.key, locale) : t("dateTbd")}</h2>
            <span className="eyebrow">{t("eventsCount", { count: day.items.length })}</span>
          </div>
          <ul className="flex flex-col gap-2">
            {day.items.map((e) => (
              <TournamentRow key={e.id} event={e} main={mainIds.has(e.id)} currency={currency} locale={locale} tz={tz} />
            ))}
          </ul>
        </section>
      ))}

      {collapsed && (
        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className={pill({ tone: "ghost", size: "md" })}
          >
            {t("showAllEvents", { count: events.length })}
          </button>
        </div>
      )}
    </div>
  );
}

function TournamentRow({
  event: e, main, currency, locale, tz,
}: { event: FestivalEvent; main: boolean; currency: string; locale: string; tz: string }) {
  const t = useTranslations("events");
  const cur = e.currency ?? currency;
  const live = e.status === "ONGOING";
  const done = e.status === "FINISHED";
  const flight = eventFlight(e);
  const sub = [e.gameType, flight && (flight === "final" ? t("finalDay") : /^\d/.test(flight) ? t("dayFlight", { flight }) : flight), e.reEntry != null && (e.reEntry ? t("reEntry") : t("noReEntry"))]
    .filter(Boolean)
    .join(" · ");

  return (
    <li
      className={cn(
        "grid grid-cols-[48px_1fr_auto] items-center gap-x-3 gap-y-1 rounded-2xl border border-ink/8 bg-surface px-4 py-3 md:grid-cols-[64px_1fr_110px_110px] md:gap-x-4 md:px-5 md:py-3.5",
        main && "border-brand/40 shadow-[inset_3px_0_0_var(--color-brand)]",
        live && "border-live/55",
        done && "opacity-60",
      )}
    >
      <span className={cn("num text-sm font-semibold text-muted-foreground md:text-[15px]", live && "text-live")}>
        {formatEventTime(e.startDate, tz) || "—"}
      </span>
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-semibold md:text-[15px]">{eventName(e, locale)}</span>
          {main && (
            <span className="hidden shrink-0 rounded-full bg-brand/16 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-brand sm:inline">
              {t("mainBadge")}
            </span>
          )}
          {live && (
            <span className="shrink-0 rounded-full bg-live px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-live-foreground">
              {t("status.ONGOING")}
            </span>
          )}
        </div>
        {sub && <div className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</div>}
      </div>
      <div className="text-right">
        <span className="eyebrow hidden tracking-[0.12em] md:block">{t("buyIn")}</span>
        <b className="num text-sm md:text-[15px]">{e.buyIn != null ? formatMoney(e.buyIn, cur, locale, e.buyIn >= 10000) : "—"}</b>
      </div>
      <div className="col-start-2 md:col-start-auto md:text-right">
        <span className="eyebrow hidden tracking-[0.12em] md:block">{t("guarantee")}</span>
        <b className={cn("num text-sm md:text-[15px]", e.guarantee != null && !done && "text-brand")}>
          {e.guarantee != null ? (
            <>
              <span className="text-muted-foreground md:hidden">GTD </span>
              {formatMoney(e.guarantee, cur, locale, true)}
            </>
          ) : (
            <span className="hidden md:inline">—</span>
          )}
        </b>
      </div>
    </li>
  );
}

/** Sidebar list: one line per distinct main event (flights collapsed into a date range). */
function MainEvents({ events, currency, locale, tz }: { events: FestivalEvent[]; currency: string; locale: string; tz: string }) {
  const t = useTranslations("events");
  const byName = new Map<string, FestivalEvent[]>();
  for (const e of events) {
    const key = eventBaseName(e.nameEn).replace(/\s*\d+-max$/i, "");
    byName.set(key, [...(byName.get(key) ?? []), e]);
  }
  const rows = [...byName.values()].slice(0, 5);
  if (rows.length === 0) return null;

  return (
    <Tile className="p-5">
      <span className="eyebrow">{t("mainEvents")}</span>
      <ul className="mt-3.5 flex flex-col gap-3.5">
        {rows.map((flights) => {
          const first = flights[0];
          const last = flights[flights.length - 1];
          const cur = first.currency ?? currency;
          const from = shortDate(first.startDate, tz, locale);
          const to = shortDate(last.startDate, tz, locale);
          const gtd = flights.find((f) => f.guarantee != null)?.guarantee;
          return (
            <li key={first.id} className="flex items-baseline justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{eventBaseName(pick(first, locale)).replace(/\s*\d+-max$/i, "")}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">{from === to ? from : `${from} – ${to}`}</div>
              </div>
              <div className="shrink-0 text-right">
                {gtd != null && <div className="num text-base text-brand">{formatMoney(gtd, cur, locale, true)}</div>}
                {first.buyIn != null && <div className="text-xs text-muted-foreground">{formatMoney(first.buyIn, cur, locale)}</div>}
              </div>
            </li>
          );
        })}
      </ul>
    </Tile>
  );
}

function Results({ festival, locale, tz }: { festival: FestivalDetail; locale: string; tz: string }) {
  const groups = groupResultsByEvent(festival.results, festival.events.map((e) => e.id));
  const byId = new Map(festival.events.map((e) => [e.id, e]));

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      {groups.map(({ eventId, items }) => (
        <ResultCard key={eventId} festivalSlug={festival.slug} event={byId.get(eventId)!} items={items} locale={locale} tz={tz} />
      ))}
    </div>
  );
}

function ResultCard({
  festivalSlug, event, items, locale, tz,
}: { festivalSlug: string; event: FestivalEvent; items: FestivalResult[]; locale: string; tz: string }) {
  const t = useTranslations("events");
  const tp = useTranslations("players");
  const cur = event.currency ?? "USD";
  // `items` is the event's top 20; «Show all» loads the full table page by page
  const [expanded, setExpanded] = useState(false);
  const total = event.resultsTotal ?? items.length;
  const fetchAll = expanded && total > items.length;
  const full = useEventResults(festivalSlug, event.slug, fetchAll);
  const rows = fetchAll && full.data ? full.data.pages.flat() : items;
  const more = "w-full cursor-pointer border-t border-ink/7 py-3.5 text-center text-[13px] font-semibold text-brand disabled:opacity-60";
  const eyebrow = [shortDate(event.startDate, tz, locale), event.gameType, event.buyIn != null && formatMoney(event.buyIn, cur, locale, event.buyIn >= 10000)]
    .filter(Boolean)
    .join(" · ");

  return (
    <Tile>
      <div className="flex items-start justify-between gap-4 px-4 pb-3 pt-4 md:px-5">
        <div className="min-w-0">
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h2 className="mt-1.5 text-base md:text-lg">{eventName(event, locale)}</h2>
        </div>
        {(event.prizePool != null || event.entries != null) && (
          <div className="shrink-0 text-right">
            {event.prizePool != null && <div className="num text-base md:text-lg">{formatMoney(event.prizePool, cur, locale, true)}</div>}
            {event.entries != null && <div className="text-xs text-muted-foreground">{t("entriesCount", { count: event.entries })}</div>}
          </div>
        )}
      </div>
      <ul>
        {rows.map((r) => {
          const top = r.position != null && r.position <= 3;
          return (
            <li key={r.id} className="border-t border-ink/7">
              <Link href={`/players/${r.player.slug}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2/60 md:px-5">
                <span
                  aria-label={t("place")}
                  className={cn(
                    "num grid h-7 min-w-[34px] place-items-center rounded-full bg-surface-2 px-2 text-[13px]",
                    top && "bg-brand text-brand-foreground shadow-[0_0_14px_color-mix(in_srgb,var(--color-brand)_45%,transparent)]",
                  )}
                >
                  {r.position ?? "—"}
                </span>
                <Avatar src={r.player.photoUrl} name={pick(r.player, locale)} className="size-9 ring-2 ring-brand ring-offset-2 ring-offset-surface" />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                  {r.player.flagEmoji && <span className="mr-1.5">{r.player.flagEmoji}</span>}
                  {pick(r.player, locale)}
                </span>
                <b className="num text-sm md:text-[15px]">
                  {r.prize != null ? formatMoney(r.prize, r.currency ?? cur, locale) : "—"}
                </b>
              </Link>
            </li>
          );
        })}
      </ul>
      {!expanded && total > items.length && (
        <button type="button" onClick={() => setExpanded(true)} className={more}>
          {t("showAllResults", { count: total })}
        </button>
      )}
      {fetchAll && full.hasNextPage && (
        <button type="button" onClick={() => full.fetchNextPage()} disabled={full.isFetchingNextPage} className={more}>
          {tp("showMore")}
        </button>
      )}
    </Tile>
  );
}
