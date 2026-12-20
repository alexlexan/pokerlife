// A learn page (game rules, hand rankings): breadcrumb, eyebrow, h1 + subtitle, lead, TOC,
// sections, FAQ and related pages. Layout of the desktop frames: 240px sticky TOC + a 760px article from lg.
import { useFormatter, useTranslations } from "next-intl";
import type { LearnTile } from "@/content/learn/registry";
import type { LearnPage } from "@/content/learn/types";
import { Link } from "@/i18n/navigation";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { Blocks, PROSE } from "./blocks";
import { Faq } from "./faq";
import { GameTile } from "./game-tile";
import { PageTocAside, PageTocDropdown, type TocItem } from "./page-toc";
import { RichText } from "./rich-text";

const FAQ_ID = "faq";

export function LearnPageView({
  page,
  related = [],
  kind = "rules",
  section,
  eyebrowExtra,
  afterLead,
  asideExtra,
  afterFaq,
  relatedNode,
}: {
  page: Omit<LearnPage, "tile" | "related"> & { related?: string[] };
  /** `page.related` resolved by the route (registry loadTiles). */
  related?: LearnTile[];
  /** rules — a game page («Правила игр» in the eyebrow and breadcrumb); guide — hand rankings and the like. */
  kind?: "rules" | "guide";
  /** Middle breadcrumb link and eyebrow instead of «Правила игр» (strategy: { label: "Стратегия", href: "/learn/strategy" }). */
  section?: { label: string; href: string };
  /** Shown in the eyebrow after the section label (strategy: the group, «Основы»). */
  eyebrowExtra?: string;
  /** «Главное» right after the lead. */
  afterLead?: React.ReactNode;
  /** «Путь новичка» card under the TOC (sticky with it). */
  asideExtra?: React.ReactNode;
  /** «Дальше» and «Источники» after the FAQ. */
  afterFaq?: React.ReactNode;
  /** Own «Читайте также» instead of the GameTile one. */
  relatedNode?: React.ReactNode;
}) {
  const t = useTranslations("learn");
  const format = useFormatter();
  const level = t(`level.${page.level}`);
  const minutes = t("minutes", { n: page.minutes });
  const readNote = page.updated
    ? t("updated", { date: format.dateTime(new Date(page.updated), { day: "numeric", month: "short", year: "numeric" }) })
    : level;
  const toc: TocItem[] = [
    ...page.sections.map((s) => ({ id: s.id, title: s.toc ?? s.title })),
    ...(page.faq.length ? [{ id: FAQ_ID, title: t("faq") }] : []),
  ];

  return (
    <div className={cn(PAGE, "pb-20")}>
      <nav aria-label={t("breadcrumb")} className="pt-4 text-xs text-muted-foreground md:pt-7 md:text-13">
        <Link href="/learn" className="hover:text-ink">
          {t("title")}
        </Link>
        <span aria-hidden className="mx-1.5 opacity-50">/</span>
        {section ? (
          <>
            <Link href={section.href} className="hover:text-ink">
              {section.label}
            </Link>
            <span aria-hidden className="mx-1.5 opacity-50">/</span>
          </>
        ) : (
          kind === "rules" && (
            <>
              {t("eyebrow")}
              <span aria-hidden className="mx-1.5 opacity-50">/</span>
            </>
          )
        )}
        <span aria-current="page" className="text-ink">
          {page.title}
        </span>
      </nav>

      <div className="mt-4 lg:mt-7 lg:grid lg:grid-cols-[240px_minmax(0,760px)] lg:gap-16">
        <aside className="hidden lg:block">
          <PageTocAside items={toc} minutes={minutes} note={readNote} prereq={page.prereq} extra={asideExtra} />
        </aside>

        <article className="min-w-0">
          <span className="eyebrow">
            {section?.label ?? (kind === "rules" ? t("eyebrow") : t("title"))}
            {eyebrowExtra && ` · ${eyebrowExtra}`} · {level} · {minutes}
          </span>
          <h1 className="mt-2 text-[28px] leading-[1.1] md:mt-3 md:text-[46px] md:leading-[1.06]">{page.h1 ?? page.title}</h1>
          {page.subtitle && <p className="mt-1.5 text-13 text-muted-foreground md:mt-2 md:text-sm">{page.subtitle}</p>}
          <p className={cn("mt-3.5", PROSE, "md:text-lg")}>
            <RichText text={page.lead} />
          </p>
          {afterLead}
          <div className="lg:hidden">
            <PageTocDropdown items={toc} />
          </div>

          {page.sections.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-24">
              {s.badge ? (
                <div className="mt-8 flex items-center gap-2.5 md:mt-9">
                  <em className="inline-flex h-[26px] items-center rounded-full bg-brand/16 px-2.5 text-xs-plus font-bold tracking-[0.08em] text-brand-text uppercase not-italic">
                    {s.badge}
                  </em>
                  <h3 className="text-lg md:text-xl">{s.title}</h3>
                </div>
              ) : (
                <h2 className="mt-9 text-[21px] leading-[1.2] md:mt-14 md:text-[28px]">{s.title}</h2>
              )}
              <Blocks blocks={s.blocks} />
            </section>
          ))}

          {page.faq.length > 0 && (
            <section id={FAQ_ID} className="scroll-mt-24">
              <h2 className="mt-9 text-[21px] leading-[1.2] md:mt-14 md:text-[28px]">{t("faq")}</h2>
              <Faq items={page.faq} />
            </section>
          )}

          {afterFaq}

          {relatedNode ?? (related.length > 0 && (
            <section>
              <h2 className="mt-9 text-[21px] leading-[1.2] md:mt-14 md:text-[28px]">{t("related")}</h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                {related.map((r) => (
                  <GameTile
                    key={r.slug}
                    href={`/learn/${r.slug}`}
                    tone={r.tone}
                    name={r.name}
                    text={r.text}
                    meta={`${t(`level.${r.level}`)} · ${t("minutes", { n: r.minutes })}`}
                    cards={r.cards}
                  />
                ))}
              </div>
            </section>
          ))}
        </article>
      </div>
    </div>
  );
}
