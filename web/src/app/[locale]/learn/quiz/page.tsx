// /learn/quiz — the quiz hub: a card per game (QUIZ_GAMES), each leading to /learn/quiz/<game>. Rendered on the
// server; only the corner marks («✓ 10/10» / «+10 очков») are client-side (quiz-hub-marks.tsx, GET /me/quizzes).
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PlayingCard } from "@/components/learn/playing-card";
import { JsonLd } from "@/components/seo/json-ld";
import { Link } from "@/i18n/navigation";
import { learnBreadcrumb } from "@/lib/learn/json-ld";
import { QUIZ_GAMES, QUIZ_HUB, quizPath, type QuizGame } from "@/lib/learn/quiz-games";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { QuizHubMark } from "./quiz-hub-marks";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "learn.quiz.hub" });
  return pageMetadata({ locale, path: QUIZ_HUB, title: t("seoTitle"), description: t("description") });
}

/** Each card's felt (the learn hub's GameTile tones) and a hand of its game. */
const CARD_ART: Record<QuizGame, { felt: string; cards: string[] }> = {
  holdem: { felt: "bg-[radial-gradient(120%_90%_at_50%_110%,var(--tile-green),var(--tile-green-lo)_70%)]", cards: ["As", "Kh"] },
  omaha: { felt: "bg-[radial-gradient(120%_90%_at_50%_110%,var(--tile-blue),var(--tile-blue-lo)_70%)]", cards: ["Ah", "Kh", "Qs", "Js"] },
  "short-deck": { felt: "bg-[radial-gradient(120%_90%_at_50%_110%,var(--tile-red),var(--tile-red-lo)_70%)]", cards: ["9s", "8h", "7d", "6c", "As"] },
  razz: { felt: "bg-[radial-gradient(120%_90%_at_50%_110%,var(--tile-violet),var(--tile-violet-lo)_70%)]", cards: ["5h", "4s", "3d", "2c", "Ah"] },
  stud: { felt: "bg-[radial-gradient(120%_90%_at_50%_110%,var(--tile-brown),var(--tile-brown-lo)_70%)]", cards: ["Kd", "Kc", "7s"] },
  "omaha-hi-lo": { felt: "bg-[radial-gradient(120%_90%_at_50%_110%,var(--tile-blue),var(--tile-blue-lo)_70%)]", cards: ["As", "2d", "Kh", "Ks"] },
};

const LINK = cn("rounded-sm hover:text-ink", FOCUS_RING);

export default async function QuizHubPage({ params }: Props) {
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
          [t("quiz.hub.title"), QUIZ_HUB],
        ])}
      />
      <nav aria-label={t("breadcrumb")} className="text-sm text-muted-foreground md:text-13">
        <Link href="/learn" className={LINK}>
          {t("title")}
        </Link>
        <span aria-hidden className="mx-1.5 opacity-50">/</span>
      </nav>
      <h1 className="mt-3 font-display text-[28px] leading-tight tracking-[-0.03em] md:mt-4 md:text-[40px]">{t("quiz.hub.title")}</h1>
      <p className="mt-2 max-w-[620px] text-[15px] leading-relaxed text-muted-foreground md:text-base">{t("quiz.hub.lead")}</p>

      <ul className="mt-6 grid gap-3 md:mt-8 md:grid-cols-2 md:gap-4">
        {QUIZ_GAMES.map((game) => {
          const g = `quiz.games.${game}` as const;
          const art = CARD_ART[game];
          return (
            <li key={game}>
              <Link
                href={quizPath(game)}
                className={cn(
                  "flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface text-ink transition-colors hover:border-brand/45",
                  FOCUS_RING,
                )}
              >
                <div className={cn("relative flex h-[108px] items-center justify-center md:h-[128px]", art.felt)}>
                  <span aria-hidden className="flex [zoom:0.8] md:[zoom:1]">
                    {art.cards.map((c, i) => (
                      // two cards tilt as on the learn hub's game tiles; more open into a fan
                      <PlayingCard
                        key={c}
                        code={c}
                        className={art.cards.length > 2 ? "-mx-3.5 origin-bottom" : cn("-mx-2", i % 2 === 0 ? "-rotate-7" : "translate-y-[-4px] rotate-6")}
                        style={art.cards.length > 2 ? { rotate: `${(i - (art.cards.length - 1) / 2) * 7}deg` } : undefined}
                      />
                    ))}
                  </span>
                  <span className="absolute top-2.5 right-2.5">
                    <QuizHubMark game={game} />
                  </span>
                </div>
                <div className="flex flex-1 flex-col px-5 pt-4 pb-5">
                  <span className="eyebrow">
                    {t(`${g}.name`)} · {t("quiz.hub.deals")}
                  </span>
                  <b className="mt-2 block font-display text-xl tracking-[-0.03em]">{t(`${g}.question`)}</b>
                  <p className="mt-1.5 text-sm leading-normal text-muted-foreground">{t(`${g}.hub`)}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      <p className="mt-6 rounded-lg border border-dashed border-live/55 px-4 py-3 text-sm text-muted-foreground md:mt-8">{t("quiz.hub.mix")}</p>
    </div>
  );
}
