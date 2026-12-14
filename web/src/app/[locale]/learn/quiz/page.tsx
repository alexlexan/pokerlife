// /learn/quiz — «Кто выиграл?». The server renders the h1, the intro and its links (crawlers and the first paint get
// real content); the 10 deals come from GET /learn/quiz and are played on the client (quiz-view.tsx).
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { Link } from "@/i18n/navigation";
import { learnBreadcrumb } from "@/lib/learn/json-ld";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { QuizView } from "./quiz-view";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "learn.quiz.games.holdem" });
  return pageMetadata({ locale, path: "/learn/quiz", title: t("seoTitle"), description: t("description") });
}

const LINK = cn("rounded-sm hover:text-ink", FOCUS_RING);

export default async function QuizPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const [t, tNav] = await Promise.all([
    getTranslations({ locale, namespace: "learn" }),
    getTranslations({ locale, namespace: "nav" }),
  ]);
  return (
    <div className="mx-auto w-full max-w-[880px] px-4 pt-3 pb-16 md:px-0 md:pt-6 md:pb-20">
      <JsonLd
        data={learnBreadcrumb(locale, tNav("home"), [
          [t("title"), "/learn"],
          [t("quiz.games.holdem.title"), "/learn/quiz"],
        ])}
      />
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm text-muted-foreground md:text-13">
        <nav aria-label={t("breadcrumb")} className="justify-self-start">
          <Link href="/learn" className={cn(LINK, "md:hidden")}>
            ✕ {t("quiz.exitShort")}
          </Link>
          <span className="max-md:hidden">
            <Link href="/learn" className={LINK}>
              {t("title")}
            </Link>
            <span aria-hidden className="mx-1.5 opacity-50">/</span>
          </span>
        </nav>
        <h1 className="font-display text-[15px] font-bold text-ink md:text-base">{t("quiz.games.holdem.title")}</h1>
        <span className="justify-self-end">
          <Link href="/learn/hand-rankings" className={cn(LINK, "md:hidden")}>
            {t("quiz.rules")}
          </Link>
          <Link href="/learn" className={cn(LINK, "max-md:hidden")}>
            {t("quiz.exit")} ✕
          </Link>
        </span>
      </div>

      <QuizView game="holdem" />

      <section aria-labelledby="quiz-intro" className="mx-auto mt-14 max-w-[720px] border-t border-line pt-8 text-[15px] leading-relaxed text-muted-foreground">
        <h2 id="quiz-intro" className="text-xl text-ink md:text-2xl">
          {t("quiz.games.holdem.introTitle")}
        </h2>
        <p className="mt-3">{t("quiz.games.holdem.intro")}</p>
        <p className="mt-4 text-ink">{t("quiz.introLinks")}</p>
        <ul className="mt-2 flex flex-col gap-1.5">
          <li>
            <Link href="/learn/hand-rankings" className={cn("rounded-sm font-medium text-brand-text hover:underline", FOCUS_RING)}>
              {t("quiz.links.hand-rankings")} →
            </Link>
          </li>
          <li>
            <Link href="/learn/texas-holdem" className={cn("rounded-sm font-medium text-brand-text hover:underline", FOCUS_RING)}>
              {t("quiz.links.texas-holdem")} →
            </Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
