import { visibleInLocale } from "@/entities/post";
import type { ReactNode } from "react";
import { RemoteImage } from "@/components/ui/remote-image";
import { getFormatter, getTranslations } from "next-intl/server";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { FestivalDetail, FestivalEvent, FestivalResult, Market } from "@/types/api";
import { pill } from "@/components/ui/pill";
import { GlassPill } from "@/components/ui/glass-pill";
import { Tile } from "@/components/ui/tile";
import { TabPanels } from "@/components/ui/tab-panels";
import { Countdown, FestivalDay } from "@/components/events/countdown";
import { MarketCard } from "@/components/predictions/market-card";
import {
  countdownTarget, eventBaseName, eventFlight, formatEventTime, groupEventsByDay, groupResultsByEvent, groupResultsByTournament, localName, mainEventIds, slugGradient, utcOffsetLabel,
} from "@/lib/derive";
import { type Formatter, formatDate, formatDateRange, formatMoney, formatNumber } from "@/lib/format";
import type { Locale } from "@/lib/seo";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { FestivalPostCard, FestivalPosts } from "./festival-posts";
import { FestivalVideos } from "./festival-videos";
import { FestivalResultRow } from "./festival-result-row";
import { ResultRowsMore } from "./festival-results";
import { ScheduleFilter, type ScheduleDay } from "./festival-schedule";

type Tab = "schedule" | "finished" | "predictions" | "results" | "videos" | "news";
type T = Awaited<ReturnType<typeof getTranslations<"events">>>;

/** Tournament name for display: without the day/flight tail that sources glue to it. */
const eventName = (e: FestivalEvent, locale: string) => eventBaseName(localName(e, locale));

/**
 * Festival page, rendered on the server: hero, facts, the schedule, results tables and news are all in
 * the HTML (every tab; the tab bar only toggles visibility). Client islands: tabs, schedule filters and
 * «Show all», «Show all results», the countdown, the post cards and their modal.
 */
export async function FestivalView({ festival, markets, locale }: { festival: FestivalDetail; markets: Market[]; locale: Locale }) {
  const [t, format] = await Promise.all([getTranslations({ locale, namespace: "events" }), getFormatter({ locale })]);
  const tz = festival.timezone ?? "UTC";
  // `seriesResults` may be missing while the web is deployed ahead of the api
  const seriesResults = festival.seriesResults ?? [];
  const hasResults = festival.results.length > 0 || seriesResults.length > 0;
  const resultGroups = new Set(festival.results.map((r) => r.eventId)).size + groupResultsByTournament(seriesResults).length;
  // on /en without the posts that mean nothing without their Russian-text images
  const posts = visibleInLocale(festival.posts, locale);
  const hasNews = posts.length > 0;
  // may be missing while the web is deployed ahead of the api, or in a page cached before the field existed
  const videos = festival.videos ?? [];

  const name = localName(festival, locale);
  // Counts down to the first tournament (venue time), not to a midnight that may already have passed.
  const target = countdownTarget(festival);
  const currency = festival.guaranteeCurrency ?? festival.events.find((e) => e.currency)?.currency ?? "USD";
  const place = [festival.venue, festival.location, festival.country].filter(Boolean).join(" · ");
  // A highlight only means something while it picks out a minority of the schedule.
  const allMain = mainEventIds(festival.events);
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
      [t("entries"), festival.entries != null ? formatNumber(format, festival.entries) : "", false],
      [t("prizePool"), festival.prizePool != null ? formatMoney(festival.prizePool, "USD", locale, true) : "", true],
    ] as [string, string, boolean][]
  ).filter(([, value]) => value);

  // While a series runs, played tournaments move to their own tab so the schedule opens on what is still ahead;
  // a series with everything played (or nothing yet) keeps one schedule.
  const doneEvents = festival.events.filter((e) => e.status === "FINISHED");
  const splitDone = doneEvents.length > 0 && doneEvents.length < festival.events.length;
  const scheduleEvents = splitDone ? festival.events.filter((e) => e.status !== "FINISHED") : festival.events;

  const tabs = [
    { value: "schedule" as const, label: t("tabSchedule"), count: scheduleEvents.length },
    ...(splitDone ? [{ value: "finished" as const, label: t("tabFinished"), count: doneEvents.length }] : []),
    ...(markets.length ? [{ value: "predictions" as const, label: t("tabPredictions"), count: markets.length }] : []),
    ...(hasResults ? [{ value: "results" as const, label: t("tabResults"), count: resultGroups }] : []),
    ...(videos.length ? [{ value: "videos" as const, label: t("tabVideos"), count: videos.length }] : []),
    ...(hasNews ? [{ value: "news" as const, label: t("tabNews"), count: posts.length }] : []),
  ];

  const panels: Partial<Record<Tab, ReactNode>> = {
    // minmax(0,…): a long tournament name is cut with «…» instead of widening the column past a phone's screen
    schedule: (
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Schedule events={scheduleEvents} upcoming={festival.status === "UPCOMING"} mainIds={mainIds} currency={currency} locale={locale} tz={tz} t={t} format={format} />
        <aside className="flex min-w-0 flex-col gap-4">
          <MainEvents events={festival.events.filter((e) => allMain.has(e.id))} currency={currency} locale={locale} tz={tz} t={t} format={format} />
          <Tile className="p-5">
            <span className="eyebrow">{t("venue")}</span>
            <div className="mt-2.5 text-15 font-semibold">{festival.venue ?? [festival.location, festival.country].filter(Boolean).join(", ")}</div>
            <div className="mt-1 text-13 leading-relaxed text-muted-foreground">
              {festival.venue && [festival.location, festival.country].filter(Boolean).join(", ")}
              {festival.timezone && (
                <>
                  {festival.venue && <br />}
                  {t("localTime", { offset: utcOffsetLabel(festival.timezone) })}
                </>
              )}
            </div>
          </Tile>
          {hasNews && <FestivalPostCard index={0} />}
        </aside>
      </div>
    ),
    ...(splitDone
      ? {
          finished: (
            <div className="min-w-0 lg:max-w-[calc(100%-372px)]">
              <Schedule events={doneEvents} upcoming={false} newestFirst mainIds={mainIds} currency={currency} locale={locale} tz={tz} t={t} format={format} />
            </div>
          ),
        }
      : {}),
    ...(markets.length
      ? {
          predictions: (
            <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {markets.map((m) => (
                <MarketCard key={m.slug} market={m} />
              ))}
            </div>
          ),
        }
      : {}),
    ...(hasResults ? { results: <Results festival={festival} locale={locale} tz={tz} t={t} format={format} /> } : {}),
    ...(videos.length ? { videos: <FestivalVideos ids={videos} title={(n) => t("videoTitle", { name, n })} /> } : {}),
    ...(hasNews
      ? {
          news: (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((post, i) => (
                <FestivalPostCard key={post.id} index={i} />
              ))}
            </div>
          ),
        }
      : {}),
  };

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
            <RemoteImage src={festival.coverUrl} alt={name} fill preload sizes="(min-width: 768px) 640px, 100vw" className="object-cover" />
          )}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,var(--color-surface))] md:bg-[linear-gradient(90deg,transparent_50%,var(--color-surface))]" />
          <GlassPill
            className={cn(
              "absolute left-4 top-4 px-2.5 py-1 text-xs-plus md:left-5 md:top-5",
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
            {festival.status === "UPCOMING" && target ? (
              <Countdown target={target} festival={festival} />
            ) : festival.status === "ONGOING" && festival.dayNumber ? (
              <FestivalDay day={festival.dayNumber} total={festival.totalDays} />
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

      <FestivalPosts posts={posts}>
        <TabPanels
          className="mt-6 md:mt-8 md:justify-start"
          panelsClassName="pt-5"
          items={tabs}
          initial={festival.status === "FINISHED" && hasResults ? "results" : "schedule"}
          panels={panels}
        />
      </FestivalPosts>
    </div>
  );
}

function dayLabel(format: Formatter, key: string): string {
  return formatDate(format, `${key}T00:00:00Z`, { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });
}

/** "4 дек" of an event start in the venue's zone. */
function shortDate(format: Formatter, iso: string | null, tz: string): string {
  return iso ? formatDate(format, iso, { day: "numeric", month: "short", timeZone: tz }) : "";
}

interface Ctx {
  currency: string;
  locale: string;
  tz: string;
  t: T;
  format: Formatter;
}

/** The whole schedule, grouped by venue-zone day; the client island filters and collapses it. */
function Schedule({ events, upcoming, newestFirst = false, mainIds, ...ctx }: Ctx & { events: FestivalEvent[]; upcoming: boolean; newestFirst?: boolean; mainIds: Set<string> }) {
  const { t, format, tz } = ctx;
  if (events.length === 0) return <p className="py-16 text-center text-muted-foreground">{t(upcoming ? "noSchedule" : "noScheduleYet")}</p>;

  const days: ScheduleDay[] = groupEventsByDay(events, tz).map((day) => ({
    key: day.key,
    label: day.key ? dayLabel(format, day.key) : t("dateTbd"),
    events: day.items.map((e) => ({ id: e.id, game: e.gameType, main: mainIds.has(e.id) })),
  }));
  // played tournaments: the last day first
  if (newestFirst) days.reverse().forEach((d) => d.events.reverse());
  const rows = Object.fromEntries(events.map((e) => [e.id, <TournamentRow key={e.id} event={e} main={mainIds.has(e.id)} {...ctx} />]));
  const games = [...new Set(events.map((e) => e.gameType).filter((g): g is string => !!g))];

  return <ScheduleFilter days={days} rows={rows} games={games} hasMain={mainIds.size > 0} total={events.length} />;
}

function TournamentRow({ event: e, main, currency, locale, tz, t }: Ctx & { event: FestivalEvent; main: boolean }) {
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
      <span className={cn("num text-sm font-semibold text-muted-foreground md:text-15", live && "text-live")}>
        {formatEventTime(e.startDate, tz) || "—"}
      </span>
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-semibold md:text-15">{eventName(e, locale)}</span>
          {main && (
            <span className="hidden shrink-0 rounded-full bg-brand/16 px-2 py-0.5 text-2xs font-bold uppercase tracking-[0.08em] text-brand sm:inline">
              {t("mainBadge")}
            </span>
          )}
          {live && (
            <span className="shrink-0 rounded-full bg-live px-2 py-0.5 text-2xs font-bold uppercase tracking-[0.08em] text-live-foreground">
              {t("status.ONGOING")}
            </span>
          )}
        </div>
        {sub && <div className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</div>}
      </div>
      <div className="text-right">
        <span className="eyebrow hidden tracking-[0.12em] md:block">{t("buyIn")}</span>
        <b className="num text-sm md:text-15">{e.buyIn != null ? formatMoney(e.buyIn, cur, locale, e.buyIn >= 10000) : "—"}</b>
      </div>
      <div className="col-start-2 md:col-start-auto md:text-right">
        <span className="eyebrow hidden tracking-[0.12em] md:block">{t("guarantee")}</span>
        <b className={cn("num text-sm md:text-15", e.guarantee != null && !done && "text-brand")}>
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
function MainEvents({ events, currency, locale, tz, t, format }: Ctx & { events: FestivalEvent[] }) {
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
          const from = shortDate(format, first.startDate, tz);
          const to = shortDate(format, last.startDate, tz);
          const gtd = flights.find((f) => f.guarantee != null)?.guarantee;
          return (
            <li key={first.id} className="flex items-baseline justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{eventBaseName(localName(first, locale)).replace(/\s*\d+-max$/i, "")}</div>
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

function Results({ festival, ...ctx }: Omit<Ctx, "currency"> & { festival: FestivalDetail }) {
  const groups = groupResultsByEvent(festival.results, festival.events.map((e) => e.id));
  const byId = new Map(festival.events.map((e) => [e.id, e]));
  // our players' results matched to the series by name and dates, one card per Hendon Mob tournament
  const tournaments = groupResultsByTournament(festival.seriesResults ?? []);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
      {groups.map(({ eventId, items }) => (
        <ResultCard key={eventId} festivalSlug={festival.slug} event={byId.get(eventId)!} items={items} {...ctx} />
      ))}
      {tournaments.map((g) => (
        <TournamentResultCard key={g.name} name={g.name} date={g.date} items={g.items} {...ctx} />
      ))}
    </div>
  );
}

function TournamentResultCard({
  name, date, items, locale, tz, t, format,
}: Omit<Ctx, "currency"> & { name: string; date: string | null; items: FestivalResult[] }) {
  return (
    <Tile>
      <div className="px-4 pb-3 pt-4 md:px-5">
        {date && <span className="eyebrow">{shortDate(format, date, tz)}</span>}
        <h2 className="mt-1.5 text-base md:text-lg">{name || "—"}</h2>
      </div>
      <ul>
        {items.map((r) => (
          <FestivalResultRow key={r.id} result={r} currency={r.currency ?? "USD"} locale={locale} placeLabel={t("place")} />
        ))}
      </ul>
    </Tile>
  );
}

function ResultCard({
  festivalSlug, event, items, locale, tz, t, format,
}: Omit<Ctx, "currency"> & { festivalSlug: string; event: FestivalEvent; items: FestivalResult[] }) {
  const cur = event.currency ?? "USD";
  // `items` is the event's top 20; «Show all» loads the full table page by page
  const total = event.resultsTotal ?? items.length;
  const eyebrow = [shortDate(format, event.startDate, tz), event.gameType, event.buyIn != null && formatMoney(event.buyIn, cur, locale, event.buyIn >= 10000)]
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
      <ResultRowsMore festivalSlug={festivalSlug} eventSlug={event.slug} total={total} shown={items.length} currency={cur}>
        {items.map((r) => (
          <FestivalResultRow key={r.id} result={r} currency={cur} locale={locale} placeLabel={t("place")} />
        ))}
      </ResultRowsMore>
    </Tile>
  );
}
