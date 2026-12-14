// /learn/tools/equity — the poker equity calculator. The server renders the h1, the lead, the notes, the FAQ and the
// JSON-LD (WebApplication + FAQPage + breadcrumb); the calculator itself is client-side (equity-view.tsx), inside
// Suspense because it reads the query string. There is no /learn/tools page: the breadcrumb goes straight to /learn.
import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Faq } from "@/components/learn/faq";
import { EquityView } from "@/components/learn/tools/equity-view";
import { JsonLd } from "@/components/seo/json-ld";
import type { LearnPage } from "@/content/learn/types";
import { Link } from "@/i18n/navigation";
import { learnBreadcrumb } from "@/lib/learn/json-ld";
import { TOOL_PATH } from "@/lib/learn/tools/term-tools";
import { pageMetadata } from "@/lib/page-metadata";
import { absoluteUrl, type Locale } from "@/lib/seo";
import { FOCUS_RING, PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ locale: string }> };
type Note = { title: string; text: string; links: [label: string, href: string][] };

const PATH = TOOL_PATH.equity;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "learn.tools.equity" });
  return pageMetadata({ locale, path: PATH, title: t("seoTitle"), description: t("description") });
}

const LINK = cn("rounded-sm hover:text-ink", FOCUS_RING);

export default async function EquityPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const [t, tLearn, tNav] = await Promise.all([
    getTranslations({ locale, namespace: "learn.tools.equity" }),
    getTranslations({ locale, namespace: "learn" }),
    getTranslations({ locale, namespace: "nav" }),
  ]);
  const notes = t.raw("notes") as Note[];
  return (
    <div className={cn(PAGE, "pt-3 pb-16 md:pt-6 md:pb-20")}>
      <JsonLd data={learnBreadcrumb(locale, tNav("home"), [[tLearn("title"), "/learn"], [t("title"), PATH]])} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: t("title"),
          description: t("description"),
          url: absoluteUrl(PATH, locale),
          applicationCategory: "GameApplication",
          operatingSystem: "Any",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          inLanguage: locale,
        }}
      />
      <nav aria-label={tLearn("breadcrumb")} className="text-sm text-muted-foreground md:text-13">
        <Link href="/learn" className={LINK}>
          {tLearn("title")}
        </Link>
        <span aria-hidden className="mx-1.5 opacity-50">/</span>
        <span aria-current="page" className="text-ink">
          {t("title")}
        </span>
      </nav>
      <h1 className="mt-3 font-display text-[28px] leading-tight tracking-[-0.03em] md:mt-4 md:text-[44px]">{t("title")}</h1>
      <p className="mt-2 max-w-[620px] text-[15px] leading-relaxed text-muted-foreground md:text-base">{t("lead")}</p>

      <Suspense fallback={<div className="mt-6 min-h-[600px]" />}>
        <EquityView />
      </Suspense>

      <ul className="mt-6 grid gap-3 md:grid-cols-3 md:gap-4">
        {notes.map((n) => (
          <li key={n.title} className="rounded-2xl border border-line bg-surface p-5 md:p-6">
            <h2 className="font-display text-lg tracking-[-0.02em]">{n.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{n.text}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {n.links.map(([label, href]) => (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "inline-flex min-h-[34px] items-center rounded-full border border-line px-3.5 text-13 font-medium transition-colors hover:border-brand/45",
                    href.startsWith("/learn/tools") && "text-brand-text",
                    FOCUS_RING,
                  )}
                >
                  {label} →
                </Link>
              ))}
            </div>
          </li>
        ))}
      </ul>

      <section className="mx-auto mt-10 max-w-[880px] md:mt-14">
        <h2 className="text-[21px] leading-[1.2] md:text-[28px]">{tLearn("faq")}</h2>
        <Faq items={t.raw("faq") as LearnPage["faq"]} />
      </section>
    </div>
  );
}
