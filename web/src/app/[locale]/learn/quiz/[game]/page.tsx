// /learn/quiz/<game> — one game's quiz («Кто выиграл?» / razz «Чья рука ниже?»), prerendered for every QUIZ_GAMES
// slug; any other slug is a 404. The server renders the h1, the intro and its links (crawlers and the first paint get
// real content); the 10 deals come from GET /learn/quiz?game= and are played on the client (../quiz-view.tsx).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { Link } from "@/i18n/navigation";
import { learnBreadcrumb } from "@/lib/learn/json-ld";
import { QUIZ_GAMES, QUIZ_HUB, QUIZ_LINKS, QUIZ_RULES, isQuizGame, quizPath } from "@/lib/learn/quiz-games";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { QuizView } from "../quiz-view";

type Props = { params: Promise<{ locale: string; game: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return QUIZ_GAMES.map((game) => ({ game }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, game } = await params;
  if (!isQuizGame(game)) return {};
  const t = await getTranslations({ locale, namespace: "learn.quiz.games" });
  return pageMetadata({ locale: locale as Locale, path: quizPath(game), title: t(`${game}.seoTitle`), description: t(`${game}.description`) });
}

const LINK = cn("rounded-sm hover:text-ink", FOCUS_RING);

export default async function GameQuizPage({ params }: Props) {
  const { locale, game } = await params;
  if (!isQuizGame(game)) notFound();
  setRequestLocale(locale);
  const [t, tNav] = await Promise.all([
    getTranslations({ locale, namespace: "learn" }),
    getTranslations({ locale, namespace: "nav" }),
  ]);
  const g = `quiz.games.${game}` as const;
  return (
    <div className="mx-auto w-full max-w-[880px] px-4 pt-3 pb-16 md:px-0 md:pt-6 md:pb-20">
      <JsonLd
        data={learnBreadcrumb(locale as Locale, tNav("home"), [
          [t("title"), "/learn"],
          [t("quiz.hub.title"), QUIZ_HUB],
          [t(`${g}.name`), quizPath(game)],
        ])}
      />
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm text-muted-foreground md:text-13">
        <nav aria-label={t("breadcrumb")} className="justify-self-start">
          <Link href={QUIZ_HUB} className={cn(LINK, "md:hidden")}>
            ✕ {t("quiz.exitShort")}
          </Link>
          <span className="max-md:hidden">
            <Link href="/learn" className={LINK}>
              {t("title")}
            </Link>
            <span aria-hidden className="mx-1.5 opacity-50">/</span>
            <Link href={QUIZ_HUB} className={LINK}>
              {t("quiz.hub.title")}
            </Link>
            <span aria-hidden className="mx-1.5 opacity-50">/</span>
          </span>
        </nav>
        <h1 className="text-center font-display text-[15px] font-bold text-ink md:text-base">{t(`${g}.title`)}</h1>
        <span className="justify-self-end">
          <Link href={QUIZ_RULES[game]} className={cn(LINK, "md:hidden")}>
            {t("quiz.rules")}
          </Link>
          <Link href={QUIZ_HUB} className={cn(LINK, "max-md:hidden")}>
            {t("quiz.exit")} ✕
          </Link>
        </span>
      </div>

      <QuizView game={game} />

      <section aria-labelledby="quiz-intro" className="mx-auto mt-14 max-w-[720px] border-t border-line pt-8 text-[15px] leading-relaxed text-muted-foreground">
        <h2 id="quiz-intro" className="text-xl text-ink md:text-2xl">
          {t(`${g}.introTitle`)}
        </h2>
        <p className="mt-3">{t(`${g}.intro`)}</p>
        <p className="mt-4 text-ink">{t("quiz.introLinks")}</p>
        <ul className="mt-2 flex flex-col gap-1.5">
          {QUIZ_LINKS[game].map((slug) => (
            <li key={slug}>
              <Link href={`/learn/${slug}`} className={cn("rounded-sm font-medium text-brand-text hover:underline", FOCUS_RING)}>
                {t(`quiz.links.${slug}`)} →
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
