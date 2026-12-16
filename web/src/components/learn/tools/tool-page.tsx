// The server frame of a calculator page (/learn/tools/equity, /learn/tools/icm): breadcrumb, h1 and lead, the
// client calculator inside Suspense (it reads the query string), the notes, the FAQ (when the tool has one) and the JSON-LD
// (WebApplication + FAQPage + breadcrumb). Texts come from `learn.tools.<tool>`. There is no /learn/tools page: the
// breadcrumb goes straight to /learn.
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Faq } from "@/components/learn/faq";
import { JsonLd } from "@/components/seo/json-ld";
import type { LearnPage } from "@/content/learn/types";
import { Link } from "@/i18n/navigation";
import { learnBreadcrumb } from "@/lib/learn/json-ld";
import { TOOL_PATH, type Tool } from "@/lib/learn/tools/term-tools";
import { pageMetadata } from "@/lib/page-metadata";
import { absoluteUrl, type Locale } from "@/lib/seo";
import { FOCUS_RING, PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Note = { title: string; text: string; links: [label: string, href: string][] };

export async function toolMetadata(tool: Tool, locale: Locale): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: `learn.tools.${tool}` });
  return pageMetadata({ locale, path: TOOL_PATH[tool], title: t("seoTitle"), description: t("description") });
}

const LINK = cn("rounded-sm hover:text-ink", FOCUS_RING);

export type ToolPageProps = { tool: Tool; locale: Locale; children: ReactNode };

export const ToolPage = async ({ tool, locale, children }: ToolPageProps) => {
  setRequestLocale(locale);
  const path = TOOL_PATH[tool];
  const [t, tLearn, tNav] = await Promise.all([
    getTranslations({ locale, namespace: `learn.tools.${tool}` }),
    getTranslations({ locale, namespace: "learn" }),
    getTranslations({ locale, namespace: "nav" }),
  ]);
  const notes = t.raw("notes") as Note[];
  return (
    <div className={cn(PAGE, "pt-3 pb-16 md:pt-6 md:pb-20")}>
      <JsonLd data={learnBreadcrumb(locale, tNav("home"), [[tLearn("title"), "/learn"], [t("title"), path]])} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: t("title"),
          description: t("description"),
          url: absoluteUrl(path, locale),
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

      <Suspense fallback={<div className="mt-6 min-h-[900px] md:min-h-[600px]" />}>{children}</Suspense>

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

      {t.has("faq") && (
        <section className="mx-auto mt-10 max-w-[880px] md:mt-14">
          <h2 className="text-[21px] leading-[1.2] md:text-[28px]">{tLearn("faq")}</h2>
          <Faq items={t.raw("faq") as LearnPage["faq"]} />
        </section>
      )}
    </div>
  );
};
