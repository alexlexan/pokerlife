// /learn/strategy/<slug> — a strategy article (frame v1YALQXqSr), prerendered for every live slug.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Takeaways } from "@/components/learn/blocks";
import { LearnPageView } from "@/components/learn/learn-page-view";
import { RichText } from "@/components/learn/rich-text";
import { StrategyCard } from "@/components/learn/strategy-card";
import { PathAside, PathNext } from "@/components/learn/strategy-path";
import { JsonLd } from "@/components/seo/json-ld";
import { STRATEGY_PATH, STRATEGY_SLUGS, loadStrategy, loadStrategyCards } from "@/content/learn/strategy/registry";
import { STRATEGY_RESOURCE_TYPE, learnArticle, learnBreadcrumb, strategyOgImage } from "@/lib/learn/json-ld";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => STRATEGY_SLUGS.map((slug) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const page = await loadStrategy(locale, slug);
  if (!page) return {};
  return pageMetadata({
    locale: locale as Locale,
    path: `/learn/strategy/${slug}`,
    title: page.seo.title,
    description: page.seo.description,
    type: "article",
    modifiedTime: page.updated,
    image: "file",
  });
}

export default async function StrategyArticle({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const page = await loadStrategy(locale, slug);
  if (!page) notFound();
  const [t, tl, tNav, cards] = await Promise.all([
    getTranslations({ locale, namespace: "strategy" }),
    getTranslations({ locale, namespace: "learn" }),
    getTranslations({ locale, namespace: "nav" }),
    loadStrategyCards(locale),
  ]);
  const card = (s: string) => cards.find((c) => c.slug === s);
  const related = page.related.flatMap((s) => card(s) ?? []);
  const i = STRATEGY_PATH.indexOf(slug);
  const next = i >= 0 ? card(STRATEGY_PATH[i + 1] ?? "") : undefined;
  const path = `/learn/strategy/${slug}`;
  const loc = locale as Locale;
  return (
    <>
      <JsonLd
        data={[
          learnArticle(page, loc, path, tl(`level.${page.level}`), {
            image: strategyOgImage(slug, loc),
            resourceType: STRATEGY_RESOURCE_TYPE[loc],
            published: page.published ?? page.updated,
          }),
          learnBreadcrumb(loc, tNav("home"), [
            [tl("title"), "/learn"],
            [t("title"), "/learn/strategy"],
            [page.title, path],
          ]),
        ]}
      />
      <LearnPageView
        page={page}
        eyebrowExtra={t(`group.${page.group}`)}
        section={{ label: t("title"), href: "/learn/strategy" }}
        afterLead={<Takeaways items={page.takeaways} />}
        asideExtra={i >= 0 ? <PathAside step={i + 1} total={STRATEGY_PATH.length} nextTitle={next?.title} /> : null}
        afterFaq={
          <>
            {i >= 0 && next && <PathNext step={i + 1} total={STRATEGY_PATH.length} next={next} />}
            {page.sources.length > 0 && (
              <section className="mt-9 md:mt-14">
                <h2 className="text-[21px] leading-[1.2] md:text-[28px]">{t("sources")}</h2>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-ink/82">
                  {page.sources.map((s, k) => (
                    <li key={k}>
                      <RichText text={s} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        }
        relatedNode={
          related.length > 0 && (
            <section>
              <h2 className="mt-9 text-[21px] leading-[1.2] md:mt-14 md:text-[28px]">{tl("related")}</h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                {related.map((r) => (
                  <StrategyCard key={r.slug} {...r} />
                ))}
              </div>
            </section>
          )
        }
      />
    </>
  );
}
