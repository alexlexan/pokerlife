// /learn/strategy — the strategy hub (Doop HrKSSEzZ5T desktop, kpZeKMxObm mobile): level filter, «С чего начать»,
// groups, tools, quiz. Static: the level filter is client-side (?level=…, data-level on each card).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { QuizBanner, ToolCard } from "@/components/learn/blocks";
import { RichText } from "@/components/learn/rich-text";
import { StrategyCard } from "@/components/learn/strategy-card";
import { JsonLd } from "@/components/seo/json-ld";
import { STRATEGY_PATH, loadStrategyCards, loadStrategyHub, type StrategyCardData } from "@/content/learn/strategy/registry";
import { Link } from "@/i18n/navigation";
import { learnBreadcrumb, learnItemList } from "@/lib/learn/json-ld";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { LevelFilter } from "./level-filter";

type Props = { params: Promise<{ locale: string }> };

const H2 = "text-[21px] leading-[1.2] md:text-[28px]";
const SECTION = "mt-10 md:mt-14";
const TILE = "rounded-lg border border-line bg-surface p-4 md:p-[18px]";
const MOBILE_SHOWN = 3;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const hub = await loadStrategyHub(locale);
  if (!hub) return {};
  return pageMetadata({ locale: locale as Locale, path: "/learn/strategy", title: hub.seo.title, description: hub.seo.description });
}

export default async function StrategyHubPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const hub = await loadStrategyHub(locale);
  if (!hub) notFound();
  const [t, tl, tNav, cards] = await Promise.all([
    getTranslations({ locale, namespace: "strategy" }),
    getTranslations({ locale, namespace: "learn" }),
    getTranslations({ locale, namespace: "nav" }),
    loadStrategyCards(locale)
  ]);
  if (cards.length === 0) notFound(); // until the first article is live (Task 12) the hub is a 404
  const loc = locale as Locale;
  const counts = {
    all: cards.length,
    beginner: cards.filter((c) => c.level === "beginner").length,
    intermediate: cards.filter((c) => c.level === "intermediate").length,
    advanced: cards.filter((c) => c.level === "advanced").length,
  };
  const path = STRATEGY_PATH.flatMap((s) => cards.find((c) => c.slug === s) ?? []);
  const pathMinutes = path.reduce((n, c) => n + c.minutes, 0);
  const groups = (["streets", "tournaments", "mind"] as const)
    .map((g) => ({ key: g, ...hub.groups[g], items: cards.filter((c) => c.group === g) }))
    .filter((g) => g.items.length > 0);
  const paired = groups.filter((g) => g.key !== "streets");
  const both = paired.length === 2;

  // A group: header, count, lead, grid. Below md only the first cards show; the rest open with a CSS-only toggle.
  const renderGroup = (g: (typeof groups)[number], cols: string, span: string) => {
    const extra = g.items.length - MOBILE_SHOWN;
    return (
      <section key={g.key} data-section className={cn("group/g", SECTION, span)}>
        <div className="flex items-baseline justify-between gap-4">
          <h2 className={H2}>{g.title}</h2>
          <span data-count className="text-[13px] whitespace-nowrap text-muted-foreground">{t("articles", { n: g.items.length })}</span>
        </div>
        <p className="mt-2 text-sm text-muted-foreground md:text-[15px]">{g.lead}</p>
        {extra > 0 && <input type="checkbox" id={`more-${g.key}`} data-more className="peer sr-only md:hidden" />}
        <div className={cn("mt-5 grid gap-3 md:gap-4", cols)}>
          {g.items.map((c, i) => (
            <div key={c.slug} data-level={c.level} className={i >= MOBILE_SHOWN ? "max-md:hidden max-md:group-has-[:checked]/g:block" : undefined}>
              <StrategyCard {...c} />
            </div>
          ))}
        </div>
        {extra > 0 && (
          <label
            htmlFor={`more-${g.key}`}
            data-more
            className={cn(
              "mt-3 flex h-11 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-sm font-semibold hover:border-brand/55 group-has-[:checked]/g:hidden md:hidden",
              "peer-focus-visible:ring-2 peer-focus-visible:ring-brand/60 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-ground",
            )}
          >
            {t("more", { n: extra })}
          </label>
        )}
      </section>
    );
  };

  return (
    <div className={cn(PAGE, "pb-20")}>
      <JsonLd
        data={[
          learnBreadcrumb(loc, tNav("home"), [
            [tl("title"), "/learn"],
            [t("title"), "/learn/strategy"],
          ]),
          learnItemList(loc, hub.h1, cards.map((c) => ({ name: c.title, path: `/learn/strategy/${c.slug}` }))),
        ]}
      />
      <nav aria-label={tl("breadcrumb")} className="pt-4 text-xs text-muted-foreground md:pt-7 md:text-13">
        <Link href="/learn" className="hover:text-ink">
          {tl("title")}
        </Link>
        <span aria-hidden className="mx-1.5 opacity-50">/</span>
        <span className="text-ink">{t("title")}</span>
      </nav>

      <section className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-6 md:mt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:items-end lg:gap-10">
        <div>
          <span className="eyebrow">{t("eyebrow")}</span>
          <h1 className="mt-3 max-w-[760px] text-[30px] leading-[1.08] md:text-[52px] md:leading-[1.04]">{hub.h1}</h1>
          <p className="mt-4 max-w-[640px] text-[15px] leading-[1.6] text-muted-foreground md:text-[17px]">
            <RichText text={hub.lead} />
          </p>
          <Suspense fallback={<div className="mt-6 h-9" />}>
            <LevelFilter counts={counts} />
          </Suspense>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className={TILE}>
            <b className="font-display text-2xl leading-none md:text-[28px]">{cards.length}</b>
            <span className="mt-2 block text-[13px] leading-snug text-muted-foreground">{t("countLabel", { n: cards.length })}</span>
          </div>
          {hub.stats.map((s) => (
            <div key={s.label} className={TILE}>
              <b className="font-display text-2xl leading-none md:text-[28px]">{s.value}</b>
              <span className="mt-2 block text-[13px] leading-snug text-muted-foreground">{s.label}</span>
            </div>
          ))}
          {path.length > 0 && (
            <a
              href="#start"
              className="col-span-2 rounded-lg border border-brand/35 bg-[color-mix(in_srgb,var(--accent-brand)_9%,var(--surface))] px-[18px] py-4"
            >
              <b className="block font-display text-lg md:text-xl">
                {t("path.title")} — {t("articles", { n: path.length })}
              </b>
              <span className="mt-1 block text-xs text-muted-foreground">{t("pathNote", { n: pathMinutes })}</span>
            </a>
          )}
        </div>
      </section>

      {path.length > 0 && (
        <section id="start" data-section className={cn(SECTION, "scroll-mt-20 md:scroll-mt-24")}>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className={H2}>{hub.start.title}</h2>
            <span className="text-[13px] text-muted-foreground">{hub.start.note}</span>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-5">
            {path.map((c: StrategyCardData, i) => (
              <div key={c.slug} data-level={c.level}>
                <StrategyCard {...c} step={i + 1} />
              </div>
            ))}
          </div>
        </section>
      )}

      {groups.filter((g) => g.key === "streets").map((g) => renderGroup(g, "sm:grid-cols-2 lg:grid-cols-4", ""))}
      {paired.length > 0 && (
        <div className={cn(both && "lg:grid lg:grid-cols-5 lg:gap-x-8")}>
          {paired.map((g) =>
            renderGroup(g, g.key === "mind" && both ? "sm:grid-cols-2 lg:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3", both ? (g.key === "mind" ? "lg:col-span-2" : "lg:col-span-3") : ""),
          )}
        </div>
      )}

      <section className={SECTION}>
        <div className="flex items-baseline justify-between gap-4">
          <h2 className={H2}>{hub.tools.title}</h2>
          <span className="text-[13px] text-muted-foreground">{hub.tools.note}</span>
        </div>
        <div className="mt-5 grid gap-3 md:grid-cols-3 md:gap-4 [&>a]:mt-0">
          {hub.tools.items.map((it) => (
            <ToolCard key={it.tool} tool={it.tool} kind={it.kind} name={it.name} text={it.text} compact />
          ))}
        </div>
      </section>

      <section className={SECTION}>
        <QuizBanner heading className="mt-0" />
      </section>
    </div>
  );
}
