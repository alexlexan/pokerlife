"use client";

// The end of a run — frames SVhVggQ6cc (desktop) / sDcF4XDeO3 (mobile): the score, the best on this device, the +10
// line (bonusState), the deals as ✓/✕ chips and the mistakes, each opening its deal for review.
import { goToSignIn } from "@/shared/api";
import { useLocale, useTranslations } from "next-intl";
import type { RefObject } from "react";
import { CardChip } from "@/components/learn/card-chip";
import { pill } from "@/components/ui/pill";
import type { useRunSubmit } from "@/hooks/use-quiz";
import { Link } from "@/i18n/navigation";
import { studDeciding } from "@/lib/learn/quiz-cards";
import { QUIZ_RULES, type QuizGame } from "@/lib/learn/quiz-games";
import { outcomeLine, pickLine } from "@/lib/learn/quiz-result";
import { bonusState, type Answer } from "@/lib/learn/quiz-state";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { QuizDeal } from "@/types/api";

type QuizDoneProps = {
  game: QuizGame;
  deals: QuizDeal[];
  results: boolean[];
  answers: Answer[];
  prevBest: number | null;
  onReview: (i: number) => void;
  again: () => void;
  loadingAgain: boolean;
  submit: ReturnType<typeof useRunSubmit> & { signedIn: boolean };
  resend: () => void;
  scoreRef: RefObject<HTMLHeadingElement | null>;
};

export const QuizDone = ({ game, deals, results, answers, prevBest, onReview, again, loadingAgain, submit, resend, scoreRef }: QuizDoneProps) => {
  const t = useTranslations("learn.quiz");
  const tl = useTranslations("learn");
  const locale = useLocale() as "ru" | "en";
  const total = deals.length;
  const n = results.filter(Boolean).length;
  const perfect = n === total;
  const g = `games.${game}` as const;
  const line = perfect ? t("scorePerfect") : n === total - 1 ? t("scoreAlmost", { n }) : t(`${g}.scoreTry`, { n });
  const mistakes = results.flatMap((ok, i) => (ok ? [] : [i]));

  const state = bonusState({ perfect, signedIn: submit.signedIn, sending: submit.isPending, result: submit.data, errorStatus: submit.errorStatus });
  const NOTE = {
    waiting: "bonusWaiting",
    sending: "sending",
    awarded: "bonusAwarded",
    already: "bonusAlready",
    rejected: "bonusRejected",
    banned: "bonusBanned",
    error: "bonusError",
  } as const;
  const got = state === "awarded";
  const bad = state === "rejected" || state === "banned" || state === "error";

  return (
    <div className="mx-auto max-w-[720px] pt-8 text-center md:pt-12">
      <span className="eyebrow max-md:hidden">{t("done", { name: t(`${g}.name`) })}</span>
      <span className="eyebrow md:hidden">{t("result")}</span>
      <h2 ref={scoreRef} tabIndex={-1} className="mt-3.5 text-[56px] leading-none outline-none md:text-[64px]">
        {t("score", { n, total })}
      </h2>
      <p className="mt-3 text-[15px] text-muted-foreground md:text-base">{line}</p>
      {prevBest !== null && <p className="mt-1.5 text-13 text-muted-foreground">{t("best", { n: Math.max(prevBest, n), total })}</p>}

      {state === "guest" ? (
        <div className="mt-6 flex flex-col items-center gap-3">
          <p className="text-sm text-ink">{t("signIn")}</p>
          <p className="max-w-[440px] text-13 text-muted-foreground">{t("guestWhy")}</p>
          <button type="button" className={pill({ tone: "ghost", size: "sm" })} onClick={goToSignIn}>
            {t("signInCta")}
          </button>
        </div>
      ) : (
        <div className="mt-6 flex flex-col items-center gap-3">
          <div
            role="status"
            className={cn(
              "inline-flex items-center gap-3 rounded-full border px-4 py-2.5 md:px-[22px] md:py-3.5",
              got ? "border-live bg-live/12" : bad ? "border-dashed border-destructive/55" : "border-dashed border-live/55",
            )}
          >
            <span aria-hidden className={cn("size-5 rounded-full border-2 border-live", got ? "bg-live" : "opacity-60")} />
            <b className="font-display text-base text-live-text md:text-lg">{t("bonus")}</b>
            <span className="text-13 text-muted-foreground md:text-sm">{t(NOTE[state])}</span>
          </div>
          {state === "error" && (
            <button type="button" className={pill({ tone: "ghost", size: "sm" })} onClick={resend}>
              {t("retry")}
            </button>
          )}
          {submit.data && (
            <p className="text-sm text-muted-foreground">
              {t("balance", { points: submit.data.points })} ·{" "}
              <Link href="/predictions" className={cn("rounded-sm font-medium text-brand-text hover:underline", FOCUS_RING)}>
                {t("spend")} →
              </Link>
            </p>
          )}
        </div>
      )}

      <div className="mt-6 flex flex-wrap justify-center gap-1.5">
        {results.map((ok, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onReview(i)}
            aria-label={t(ok ? "dealOk" : "dealMiss", { n: i + 1 })}
            className={cn(
              "inline-flex h-8 min-w-11 items-center justify-center gap-0.5 rounded-[10px] px-1.5 text-13 font-bold tabular-nums transition-opacity hover:opacity-85 md:h-9 md:min-w-12",
              FOCUS_RING,
              ok ? "bg-brand-solid text-brand-foreground" : "text-destructive shadow-[inset_0_0_0_1.5px_var(--destructive)]",
            )}
          >
            {i + 1}
            {/* right/wrong is not told by colour alone */}
            <span aria-hidden className="text-[11px] leading-none">
              {ok ? "✓" : "✕"}
            </span>
          </button>
        ))}
      </div>

      {mistakes.length > 0 && (
        <div className="mt-7 text-left">
          <h3 className="text-[15px] font-semibold">{t("mistakes")}</h3>
          {mistakes.map((i) => {
            const d = deals[i];
            const w = d.players[d.winners[0]];
            // the cards that decided it: the (hi) winner's hole cards that played — two of Omaha's four — or stud's
            // first to act's deciding open cards; razz has seven, so none
            const chips =
              game === "razz" ? [] : game === "stud" ? studDeciding(w.best.cards, d.reason) : w.cards.filter((c) => !game.startsWith("omaha") || w.best.cards.includes(c));
            return (
              <button
                key={i}
                type="button"
                onClick={() => onReview(i)}
                className={cn(
                  "mt-2.5 flex w-full items-center gap-3.5 rounded-[14px] border border-line bg-surface px-4 py-3.5 text-left transition-colors hover:border-ink/40",
                  FOCUS_RING,
                )}
              >
                {chips.length > 0 && (
                  <span className="flex min-w-[66px] flex-none gap-[3px] max-md:hidden">
                    {chips.map((c) => (
                      <CardChip key={c} code={c} />
                    ))}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <b className="block text-sm font-semibold">
                    {t("dealN", { n: i + 1 })} · {outcomeLine(tl, d, locale)}
                  </b>
                  <span className="mt-0.5 block text-13 text-muted-foreground">{pickLine(tl, d, answers[i], locale)}</span>
                </span>
                <span className="flex-none text-13 font-semibold text-brand-text">{t("review")}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-8 flex flex-col justify-center gap-3 md:flex-row">
        <button type="button" disabled={loadingAgain} onClick={again} className={cn(pill({ tone: "solid" }), "h-12 border-brand-solid bg-brand-solid px-6 text-[15px]")}>
          {t("again")}
        </button>
        <Link href={QUIZ_RULES[game]} className={cn(pill({ tone: "ghost" }), "h-12 px-6 text-[15px]")}>
          {t(`${g}.rulesLink`)}
        </Link>
      </div>
      <p className="mt-3.5 text-xs text-muted-foreground">{t("bonusNote")}</p>
    </div>
  );
};
