// /learn/glossary/<term> (frame kTcuI6mcBJ desktop, jrCt5rxsRT mobile): headword, names and synonyms, category,
// lead, the rich page sections and FAQ when the term has them (Gutshot) or the example otherwise, related terms,
// «Где почитать», the quiz banner on hand terms, prev/next in sort order; the category pill opens the index filtered
// to that category; aside with the A–Z rail and «Термин дня» (below the article on phones).
import { useTranslations } from "next-intl";
import { JsonLd } from "@/components/seo/json-ld";
import type { GlossaryTerm } from "@/content/learn/types";
import { Link } from "@/i18n/navigation";
import { richToPlain, specCode } from "@/lib/learn/cards";
import { glossarySetId, learnBreadcrumb } from "@/lib/learn/json-ld";
import { absoluteUrl, localePath, type Locale } from "@/lib/seo";
import { FOCUS_RING, PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { TERM_TOOLS } from "@/lib/learn/tools/term-tools";
import { Blocks, QuizBanner } from "./blocks";
import { CardChip } from "./card-chip";
import { Faq } from "./faq";
import { letterOf } from "@/lib/learn/glossary-sort";
import { LetterRail } from "./letter-rail";
import { RichText } from "./rich-text";
import { TermOfDay } from "./term-of-day";
import { ToolBanner } from "./tools/tool-banner";

export interface TermLink {
  slug: string;
  en: string;
  /** Russian name as on the term card (empty on the English page). */
  ru: string;
}

export interface TermRead {
  href: string;
  title: string;
  text?: string;
}

const H2 = "text-[19px] leading-[1.25] md:text-[22px] md:leading-[1.2]";
const SECTION = "mt-[34px] scroll-mt-24 md:mt-11";
const BOX = "rounded-xl border border-line bg-surface p-4 md:rounded-[14px] md:p-[18px]";

/** «Outs · аутс»: the first Russian name only. */
const chipLabel = (l: TermLink) => (l.ru ? `${l.en} · ${l.ru.split(",")[0].trim()}` : l.en);

export function TermView({
  term,
  locale,
  see,
  reads,
  prev,
  next,
  letters,
  total,
  home,
}: {
  term: GlossaryTerm;
  locale: Locale;
  see: TermLink[];
  reads: TermRead[];
  prev?: TermLink;
  next?: TermLink;
  letters: string[];
  total: number;
  /** «Главная»: the first breadcrumb in JSON-LD. */
  home: string;
}) {
  const t = useTranslations("learn");
  const ru = locale === "ru";
  const names = ru ? (term.page?.names ?? term.ru) : "";
  const also = term.also?.length ? t("glossary.alsoInline", { list: term.also.join(", ") }) : "";
  const subtitle = [names, also].filter(Boolean).join(" · ");
  const lead = term.page ? term.page.lead[locale] : term.def[locale];
  const sections = term.page?.[locale] ?? [];
  const faq = term.page?.faq[locale] ?? [];
  const example = term.example;
  const tool = Object.hasOwn(TERM_TOOLS, term.slug) ? TERM_TOOLS[term.slug] : null;
  const inlineExample = example && /\{[2-9TJQKA][shdc]\}/.test(example.caption[locale]);
  const url = absoluteUrl(`/learn/glossary/${term.slug}`, locale);

  return (
    <div className={cn(PAGE, "pb-20")}>
      <nav aria-label={t("breadcrumb")} className="pt-4 text-xs text-muted-foreground md:pt-7 md:text-13">
        <Link href="/learn" className="hover:text-ink">
          {t("title")}
        </Link>
        <span aria-hidden className="mx-1.5 opacity-50">/</span>
        <Link href="/learn/glossary" className="hover:text-ink">
          {t("glossary.crumb")}
        </Link>
        <span aria-hidden className="mx-1.5 opacity-50">/</span>
        <span aria-current="page" className="text-ink">
          {term.en}
        </span>
      </nav>

      <div className="mt-4 lg:mt-7 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-14">
        <article className="min-w-0">
          <span className="eyebrow max-md:hidden">{t("glossary.termEyebrow")}</span>
          <h1 className="text-[40px] leading-none break-words md:mt-3.5 md:text-[64px]">{term.en}</h1>
          <div className="mt-2.5 flex flex-col items-start gap-3 md:mt-3.5 md:flex-row md:flex-wrap md:items-center md:gap-3.5">
            {subtitle && <span className="text-sm leading-normal text-muted-foreground md:text-[17px]">{subtitle}</span>}
            <Link
              href={`/learn/glossary?cat=${term.cat}`}
              aria-label={t("glossary.catLink", { cat: t(`glossary.categories.${term.cat}`) })}
              className={cn(
                "inline-flex h-[34px] items-center rounded-full border border-ink bg-ink px-3.5 text-13 font-medium text-ground transition-opacity hover:opacity-85",
                FOCUS_RING,
              )}
            >
              {t(`glossary.short.${term.cat}`)}
            </Link>
          </div>
          <p className="mt-5 text-base leading-[1.65] text-ink/88 md:mt-7 md:text-[19px]">
            <RichText text={lead} />
          </p>

          {sections.map((s) => (
            <section key={s.id} id={s.id} className={SECTION}>
              <h2 className={H2}>{s.title}</h2>
              <Blocks blocks={s.blocks} />
            </section>
          ))}

          {!term.page && example && (
            <section className={SECTION}>
              <h2 className={H2}>{t("glossary.example")}</h2>
              <div className={cn(BOX, "mt-3 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground md:mt-3.5")}>
                {!inlineExample && example.cards.map((c, i) => <CardChip key={i} code={specCode(c)} />)}
                <RichText text={example.caption[locale]} />
              </div>
            </section>
          )}

          {faq.length > 0 && (
            <section id="faq" className={SECTION}>
              <h2 className={H2}>{t("faq")}</h2>
              <Faq items={faq} />
            </section>
          )}

          {see.length > 0 && (
            <section className={SECTION}>
              <h2 className={H2}>{t("glossary.related")}</h2>
              <div className="mt-3 flex flex-wrap gap-1.5 md:mt-3.5 md:gap-2">
                {see.map((s) => (
                  <Link
                    key={s.slug}
                    href={`/learn/glossary/${s.slug}`}
                    className={cn(
                      "inline-flex min-h-[34px] items-center rounded-full border border-line bg-surface px-3.5 py-1 text-13 text-muted-foreground transition-colors hover:text-foreground",
                      FOCUS_RING,
                    )}
                  >
                    {chipLabel(s)}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {reads.length > 0 && (
            <section className={SECTION}>
              <h2 className={H2}>{t("glossary.reads")}</h2>
              <div className="mt-3 grid gap-2 md:mt-3.5 md:grid-cols-2 md:gap-2.5">
                {reads.map((r) => (
                  <Link
                    key={r.href}
                    href={r.href}
                    className={cn(BOX, "block px-4 py-3.5 transition-colors hover:border-brand/45 md:px-5 md:py-[18px]", FOCUS_RING)}
                  >
                    <b className="block text-[15px] font-semibold md:text-base">{r.title} →</b>
                    {r.text && (
                      <span className="mt-1 block text-13 leading-normal text-muted-foreground md:mt-1.5 md:text-[13.5px]">
                        {r.text}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {tool && <ToolBanner tool={tool} className={SECTION} />}
          {term.cat === "hands" && <QuizBanner heading className={SECTION} />}

          {(prev || next) && (
            <nav className="mt-[34px] grid grid-cols-2 gap-2 md:mt-12 md:gap-2.5 md:border-t md:border-line md:pt-7">
              {prev ? <PrevNext link={prev} dir="prev" label={t("glossary.prevShort")} aria={t("glossary.prev")} /> : <span />}
              {next ? <PrevNext link={next} dir="next" label={t("glossary.nextShort")} aria={t("glossary.next")} /> : <span />}
            </nav>
          )}
        </article>

        <aside className="mt-7 flex flex-col gap-3 lg:sticky lg:top-24 lg:mt-0 lg:self-start lg:pt-2">
          <div className={BOX}>
            <span className="eyebrow">{t("glossary.az")}</span>
            <LetterRail
              present={letters}
              active={letterOf(term.en)}
              base={localePath("/learn/glossary", locale)}
              className="mt-2.5 flex flex-wrap gap-1 lg:mt-3 lg:grid lg:grid-cols-6"
              itemClassName="h-[30px] md:h-8 lg:w-auto lg:px-1"
            />
            <p className="mt-2 text-13 leading-[1.55] text-muted-foreground">
              {t("glossary.count", { count: total })} ·{" "}
              <Link href="/learn/glossary" className="font-semibold text-brand-text hover:underline">
                {t("glossary.wholeGlossary")}
              </Link>
            </p>
          </div>
          <TermOfDay count={total} className={BOX} />
        </aside>
      </div>

      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "DefinedTerm",
            name: term.en,
            ...(ru || term.also?.length ? { alternateName: [...(ru ? term.ru.split(",").map((s) => s.trim()) : []), ...(term.also ?? [])] } : {}),
            description: richToPlain(term.def[locale]),
            url,
            inLanguage: locale,
            inDefinedTermSet: {
              "@type": "DefinedTermSet",
              "@id": glossarySetId(locale),
              name: t("glossary.title"),
              url: absoluteUrl("/learn/glossary", locale),
            },
          },
          learnBreadcrumb(locale, home, [
            [t("title"), "/learn"],
            [t("glossary.crumb"), "/learn/glossary"],
            [term.en, `/learn/glossary/${term.slug}`],
          ]),
        ]}
      />
    </div>
  );
}

function PrevNext({ link, dir, label, aria }: { link: TermLink; dir: "prev" | "next"; label: string; aria: string }) {
  return (
    <Link
      href={`/learn/glossary/${link.slug}`}
      rel={dir}
      aria-label={`${aria}: ${link.en}`}
      className={cn(
        "block min-w-0 rounded-xl border border-line px-3.5 py-3 transition-colors hover:border-brand/45 md:rounded-[14px] md:px-5 md:py-4",
        dir === "next" && "text-right",
        FOCUS_RING,
      )}
    >
      <span className="text-xs-plus text-muted-foreground md:text-xs">{label}</span>
      <b className="mt-[3px] block truncate text-[15px] font-semibold md:mt-1 md:text-[17px]">{link.en}</b>
      {link.ru && <small className="block truncate text-[11.5px] text-muted-foreground md:text-[12.5px]">{link.ru}</small>}
    </Link>
  );
}
