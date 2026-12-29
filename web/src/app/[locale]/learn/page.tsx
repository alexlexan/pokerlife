// /learn — the hub (frame XrvYXOgsJD desktop, oDK8crUyIy mobile): hero with a table, «С чего начать», game rules,
// common rules, hand-rankings and glossary teasers, quiz banner. Texts come from ru|en/hub.ts; the games come from
// the registry, so only games with content show (level, minutes, tone and cards are read from each page).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { QuizBanner } from "@/components/learn/blocks";
import { CardChip } from "@/components/learn/card-chip";
import { GameTile, type GameTileTone } from "@/components/learn/game-tile";
import { PokerTable } from "@/components/learn/poker-table";
import { RichText } from "@/components/learn/rich-text";
import { JsonLd } from "@/components/seo/json-ld";
import type { HubPill } from "@/content/learn/types";
import { findTerm } from "@/content/learn/glossary";
import { GAME_SLUGS, GUIDE_SLUGS, HUB_FEATURED, loadHub, loadTiles, type LearnTile } from "@/content/learn/registry";
import { StrategyCard } from "@/components/learn/strategy-card";
import { loadStrategyCards, STRATEGY_PATH } from "@/content/learn/strategy/registry";
import { VideoCard, fetchLearnVideos } from "@/entities/learn-video";
import { Link } from "@/i18n/navigation";
import { specCode } from "@/lib/learn/cards";
import { learnBreadcrumb, learnItemList } from "@/lib/learn/json-ld";
import { TOOL_PATH, TOOLS } from "@/lib/learn/tools/term-tools";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";
import { FOCUS_RING, PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ locale: string }> };

const PANEL = "rounded-lg border border-line bg-surface";
const H2 = "text-[21px] leading-[1.2] md:text-[26px]";
const SECTION = "mt-10 md:mt-14";
const MORE = "text-sm font-semibold whitespace-nowrap text-brand-text hover:underline underline-offset-2";
/** A hub glossary chip → its term page, or the index when the name is not a term. */
function termHref(name: string) {
  const term = findTerm(name);
  return term ? `/learn/glossary/${term.slug}` : "/learn/glossary";
}
const ICON: Record<GameTileTone, string> = {
  green: "bg-(--tile-green)",
  blue: "bg-(--tile-blue)",
  red: "bg-(--tile-red)",
  violet: "bg-(--tile-violet)",
  brown: "bg-(--tile-brown)",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const hub = await loadHub(locale);
  if (!hub) return {};
  return pageMetadata({ locale: locale as Locale, path: "/learn", title: hub.seo.title, description: hub.seo.description });
}

function Pill({ pill }: { pill: HubPill }) {
  const cls = cn(
    "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold",
    pill.tone === "plain"
      ? "px-0 font-normal text-muted-foreground"
      : pill.tone === "accent"
        ? "bg-brand/18 text-brand-text"
        : "bg-surface-2 text-ink",
  );
  const body = (
    <>
      {pill.label}
      {pill.note && <small className="text-xs font-normal text-muted-foreground">{pill.note}</small>}
    </>
  );
  return pill.href ? (
    <Link href={pill.href} className={cn(cls, "hover:text-brand-text", FOCUS_RING)}>
      {body}
    </Link>
  ) : (
    <span className={cls}>{body}</span>
  );
}

export default async function LearnHubPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const hub = await loadHub(locale);
  if (!hub) notFound();
  const [t, tNav, tStrategy, games, guides, pathCards, tVideos, videos] = await Promise.all([
    getTranslations({ locale, namespace: "learn" }),
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "strategy" }),
    loadTiles(locale, GAME_SLUGS),
    loadTiles(locale, GUIDE_SLUGS),
    loadStrategyCards(locale, STRATEGY_PATH.slice(0, 4)),
    getTranslations({ locale, namespace: "learnVideos" }),
    // no answer → no block; the page itself needs no API
    fetchLearnVideos(locale as Locale, { limit: 3, ttl: 3600 }).catch(() => []),
  ]);
  const loc = locale as Locale;
  const meta = (g: LearnTile) => `${t(`level.${g.level}`)} · ${t("minutes", { n: g.minutes })}`;
  const featured = games.filter((g) => HUB_FEATURED.includes(g.slug));
  const rest = games.filter((g) => !HUB_FEATURED.includes(g.slug));

  return (
    <div className={cn(PAGE, "pb-20")}>
      <JsonLd
        data={[
          learnItemList(
            loc,
            t("title"),
            [
              ...[...games, ...guides].map((g) => ({ name: g.name, path: `/learn/${g.slug}` })),
              ...TOOLS.map((tool) => ({ name: t(`tools.hub.${tool}.name`), path: TOOL_PATH[tool] })),
            ],
          ),
          learnBreadcrumb(loc, tNav("home"), [[t("title"), "/learn"]]),
        ]}
      />
      {/* Hero */}
      <section className="grid items-center gap-6 pt-6 md:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)]">
        <div>
          <span className="eyebrow">{t("title")}</span>
          <h1 className="mt-3 text-[30px] leading-[1.08] md:mt-3.5 md:text-[52px] md:leading-[1.04]">{hub.title}</h1>
          <p className="mt-4 max-w-[520px] text-[15px] leading-[1.6] text-muted-foreground md:mt-[18px] md:text-[17px]">
            <RichText text={hub.lead} />
          </p>
          <div className="mt-6 flex flex-wrap gap-3 md:mt-7">
            {hub.cta.map((c, i) => (
              <Link
                key={c.href}
                href={c.href}
                className={cn(
                  "inline-flex h-[46px] items-center rounded-full px-[22px] text-[14.5px] font-semibold transition-opacity hover:opacity-90",
                  i === 0 ? "bg-brand-solid text-brand-foreground" : "border border-line hover:border-brand/45",
                  FOCUS_RING,
                )}
              >
                {c.label}
              </Link>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-[12.5px] text-muted-foreground md:mt-8 md:gap-x-7 md:text-13">
            {hub.stats.map((s) => (
              <span key={s.label}>
                <b className="mr-1 font-display text-base text-ink md:mr-1.5 md:text-xl">{s.value}</b>
                {s.label}
              </span>
            ))}
          </div>
        </div>
        <div aria-hidden className="hidden lg:block lg:px-10">
          <PokerTable street={hub.table.street} pot={hub.table.pot} board={hub.table.board} seats={hub.table.seats} />
        </div>
      </section>

      {/* С чего начать */}
      <section className={SECTION}>
        <h2 className={H2}>{hub.start.title}</h2>
        <div className="mt-5 grid gap-3 md:grid-cols-3 md:gap-4">
          {hub.start.items.map((it, i) => (
            <Link
              key={it.href}
              href={it.href}
              className={cn(
                PANEL,
                "flex items-center gap-3 px-3.5 py-3 transition-colors hover:border-brand/45 md:items-start md:gap-4 md:p-[22px]",
                FOCUS_RING,
              )}
            >
              <i className="grid size-9 flex-none place-items-center rounded-full bg-brand/16 font-display font-bold text-brand-text not-italic">
                {i + 1}
              </i>
              <div>
                <b className="block text-[14.5px] font-semibold md:font-display md:text-[17px]">{it.title}</b>
                <p className="mt-1.5 hidden text-[13.5px] leading-normal text-muted-foreground md:block">
                  <RichText text={it.text} />
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Правила игр */}
      <section className={SECTION}>
        <h2 className={H2}>{hub.games.title}</h2>
        {/* md+: big tiles for the featured games, compact links for the rest */}
        {featured.length > 0 && (
          <div className="mt-5 hidden gap-4 md:grid md:grid-cols-2 lg:grid-cols-4">
            {featured.map((g) => (
              <GameTile key={g.slug} href={`/learn/${g.slug}`} tone={g.tone} name={g.name} text={g.text} meta={meta(g)} cards={g.cards} />
            ))}
          </div>
        )}
        {rest.length > 0 && (
          <div className="mt-4 hidden gap-2 md:grid md:grid-cols-3 lg:grid-cols-4">
            {rest.map((g) => (
              <Link
                key={g.slug}
                href={`/learn/${g.slug}`}
                className={cn("flex flex-col gap-[3px] rounded-xl border border-line bg-surface px-3.5 py-[11px] hover:border-brand/45", FOCUS_RING)}
              >
                <b className="text-sm font-semibold">{g.name}</b>
                <small className="text-xs text-muted-foreground">{meta(g)}</small>
              </Link>
            ))}
          </div>
        )}
        {/* below md: one list, as in the mobile frame */}
        <div className="mt-3.5 flex flex-col gap-2.5 md:hidden">
          {games.map((g) => (
            <Link
              key={g.slug}
              href={`/learn/${g.slug}`}
              className={cn("flex items-center gap-3 rounded-[14px] border border-line bg-surface px-3.5 py-3", FOCUS_RING)}
            >
              <span
                aria-hidden
                className={cn("grid size-11 flex-none place-items-center rounded-[11px] font-display text-sm text-white", ICON[g.tone])}
              >
                {g.abbr}
              </span>
              <span className="min-w-0 flex-1">
                <b className="block text-[14.5px] font-semibold">{g.name}</b>
                <span className="mt-0.5 block text-xs text-muted-foreground">{meta(g)}</span>
              </span>
              <i aria-hidden className="text-lg text-muted-foreground not-italic">
                ›
              </i>
            </Link>
          ))}
        </div>
      </section>

      {/* Общие правила */}
      <section className={SECTION}>
        <div className="flex flex-col gap-1.5 lg:flex-row lg:items-baseline lg:justify-between lg:gap-6">
          <h2 className={H2}>{hub.rules.title}</h2>
          <span className="text-13 text-muted-foreground md:text-sm">{hub.rules.note}</span>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-2 md:gap-4">
          {hub.rules.items.map((r, i) => (
            <div key={r.title} className={cn(PANEL, "flex gap-4 p-4 md:px-6 md:py-[22px]")}>
              <em className="grid size-8 flex-none place-items-center rounded-[10px] bg-surface-2 font-display text-13 font-bold text-live-text not-italic">
                {String(i + 1).padStart(2, "0")}
              </em>
              <div className="min-w-0">
                <h3 className="text-base">{r.title}</h3>
                <p className="mt-2 text-sm leading-[1.6] text-ink/78 [&_strong]:text-ink">
                  <RichText text={r.text} />
                </p>
                {r.pills?.length ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {r.pills.map((p) => (
                      <Pill key={p.label} pill={p} />
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Инструменты — the header's «Обучение → Калькуляторы» lands here (/learn#tools), below the sticky header */}
      <section id="tools" className={cn(SECTION, "scroll-mt-20 md:scroll-mt-24")}>
        <h2 className={H2}>{t("tools.hub.title")}</h2>
        <p className="mt-2 text-sm text-muted-foreground md:text-[15px]">{t("tools.hub.lead")}</p>
        <div className="mt-5 grid gap-3 md:grid-cols-2 md:gap-4">
          {TOOLS.map((tool) => (
            <Link
              key={tool}
              href={TOOL_PATH[tool]}
              className={cn(PANEL, "block p-4 transition-colors hover:border-brand/45 md:px-6 md:py-[22px]", FOCUS_RING)}
            >
              <h3 className="font-display text-base md:text-lg">{t(`tools.hub.${tool}.name`)}
                <span aria-hidden> →</span>
              </h3>
              <p className="mt-2 text-sm leading-[1.6] text-ink/78">{t(`tools.hub.${tool}.text`)}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Стратегия — the first articles of the beginner path; absent until there is one */}
      {pathCards.length > 0 && (
        <section className={SECTION}>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className={H2}>{tStrategy("hubBlock.title")}</h2>
            <Link href="/learn/strategy" className={cn(MORE, FOCUS_RING)}>
              {tStrategy("hubBlock.all")} →
            </Link>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-4">
            {pathCards.map((c, i) => (
              <StrategyCard key={c.slug} {...c} step={i + 1} />
            ))}
          </div>
        </section>
      )}

      {/* Видео — the three latest; absent until the language has one */}
      {videos.length > 0 && (
        <section className={SECTION}>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className={H2}>{tVideos("title")}</h2>
            <Link href="/learn/videos" className={cn(MORE, FOCUS_RING)}>
              {tVideos("allVideos")} →
            </Link>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((v) => (
              <VideoCard key={v.slug} video={v} />
            ))}
          </div>
        </section>
      )}

      {/* Комбинации + словарь */}
      <section className={cn(SECTION, "grid gap-4 lg:grid-cols-2 lg:gap-6")}>
        <div className={cn(PANEL, "p-4 md:p-6")}>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xl md:text-[22px]">{hub.ranks.title}</h2>
            <Link href="/learn/hand-rankings" className={cn(MORE, FOCUS_RING)}>
              {hub.ranks.all} →
            </Link>
          </div>
          <div className="mt-4 flex flex-col gap-2">
            {hub.ranks.rows.map((r, i) => (
              <div
                key={r.name}
                className="flex flex-col gap-2 rounded-xl border border-line bg-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
              >
                <div>
                  <b className="text-sm font-semibold">
                    {i + 1}. {r.name}
                  </b>
                  <span className="block text-xs text-muted-foreground">{r.text}</span>
                </div>
                <span className="flex gap-1">
                  {r.cards.map((c, j) => (
                    <CardChip key={j} code={specCode(c)} />
                  ))}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className={cn(PANEL, "p-4 md:p-6")}>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xl md:text-[22px]">{hub.glossary.title}</h2>
            <Link href="/learn/glossary" className={cn(MORE, FOCUS_RING)}>
              {hub.glossary.all} →
            </Link>
          </div>
          <p className="mt-2.5 text-sm leading-[1.55] text-muted-foreground">{hub.glossary.lead}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {hub.glossary.terms.map((term) => (
              <Link
                key={term}
                href={termHref(term)}
                className={cn(
                  "inline-flex h-[34px] items-center rounded-full border border-line px-3.5 text-[13.5px] hover:border-brand/45",
                  FOCUS_RING,
                )}
              >
                {term}
              </Link>
            ))}
          </div>
          <div className="mt-5 rounded-xl border border-brand/35 bg-brand/10 p-4">
            <b className="text-sm font-semibold">{hub.glossary.featured.term}</b>
            <p className="mt-1.5 text-[13.5px] leading-normal text-muted-foreground">
              <RichText text={hub.glossary.featured.text} />
            </p>
          </div>
        </div>
      </section>

      <section className={SECTION}>
        <QuizBanner heading title={hub.quiz.title} text={hub.quiz.text} cta={hub.quiz.cta} cards={hub.quiz.cards} className="mt-0" />
      </section>
    </div>
  );
}
