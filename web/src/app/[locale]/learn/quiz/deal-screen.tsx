"use client";

// One deal of a quiz: the question, the deal (deal-table.tsx, by game), the answer bar stuck to the bottom of the
// screen (above the phone tab bar) so the answers are always in view, and after the answer the result, the reason,
// «Дальше» and the breakdown. Short screens (`short`, globals.css) get a one-row answer bar without card chips: the
// table shows the cards. Frames IJ4p7Z0fBH / H4DP2isPDv (desktop), T8uv4OHsae / _eeZgZTPCu (mobile).
import { useLocale, useTranslations } from "next-intl";
import type { RefObject } from "react";
import { CardChip } from "@/components/learn/card-chip";
import { QuizOption } from "@/components/learn/quiz-option";
import { pill } from "@/components/ui/pill";
import { Link } from "@/i18n/navigation";
import { lowLabel } from "@/lib/learn/quiz-cards";
import { QUIZ_RULES, type QuizGame } from "@/lib/learn/quiz-games";
import type { Answer, StepAnswer } from "@/lib/learn/quiz-state";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { QuizDeal } from "@/types/api";
import { DealTable } from "./deal-table";
import { useTableFit } from "./use-table-fit";

/** Stuck to the screen bottom; on phones it sits on the tab bar (mobile-tab-bar.tsx, 61 px + the safe area). */
const BAR = cn(
  "sticky bottom-0 z-20 -mx-4 border-t border-line bg-ground/92 backdrop-blur-xl",
  "max-md:bottom-[calc(61px+env(safe-area-inset-bottom))] md:mx-0 md:rounded-t-xl md:border-x",
);
/** A panel of the bar (answers or result); the inactive one is laid out invisibly on top, only to be measured. */
const PANEL = "px-4 pt-2.5 pb-3 md:pt-3 short:pt-2 short:pb-2";
const PANEL_HIDDEN = "invisible pointer-events-none absolute inset-x-0 top-0";

type T = ReturnType<typeof useTranslations<"learn">>;

/** Every step answered right (`picked` holds the answers so far, one per step). */
const allRight = (deal: QuizDeal, picked: Answer) => deal.steps.every((st, i) => picked[i] === st.answer);

export function resultHead(t: T, deal: QuizDeal, picked: Answer, locale: string) {
  const right = allRight(deal, picked);
  if (deal.answer === "split") return t(right ? "quiz.correctSplit" : "quiz.wrongSplit");
  return t(right ? "quiz.correct" : "quiz.wrong", { name: deal.players[deal.answer].name[locale as "ru" | "en"] });
}

type DealScreenProps = {
  game: QuizGame;
  deal: QuizDeal;
  reveal: boolean;
  picked: Answer;
  head: string;
  reason: string;
  onAnswer: (a: StepAnswer) => void;
  next: { label: string; short?: string; go: () => void };
  questionRef: RefObject<HTMLHeadingElement | null>;
  nextRef: RefObject<HTMLButtonElement | null>;
};

export const DealScreen = ({ game, deal, reveal, picked, head, reason, onAnswer, next, questionRef, nextRef }: DealScreenProps) => {
  const t = useTranslations("learn");
  const locale = useLocale() as "ru" | "en";
  const winners = deal.winners;
  const split = deal.answer === "split";
  const name = (i: number) => deal.players[i].name[locale];
  const hand = (i: number) => t(`hand.${deal.players[i].best.category}`);
  // razz: the hand is the low itself («лоу 8-6-4-3-2»)
  const handLine = (i: number) =>
    game === "razz" ? `${hand(i).toLocaleLowerCase(locale)} ${lowLabel(deal.players[i].best.cards)}` : hand(i).toLocaleLowerCase(locale);
  const g = `quiz.games.${game}` as const;
  const right = allRight(deal, picked);
  // winners first in the breakdown, as in the frame
  const order = [...winners, ...[0, 1, 2].filter((i) => !winners.includes(i))];
  const { wrapRef, barRef, width: tableWidth } = useTableFit();

  return (
    <>
      {/* short phones: the question is read out but not shown (the bar's answers ask it), so the table gets the room */}
      <div className="mt-3 md:mt-5 md:text-center short:max-md:mt-0">
        <h2 ref={questionRef} tabIndex={-1} className="text-xl leading-tight outline-none md:text-[28px] short:md:text-2xl short:max-md:sr-only">
          {t(`${g}.ask`)}
        </h2>
        <p className="mt-1 text-13 text-muted-foreground max-md:hidden md:text-sm short:hidden">
          {reveal ? t(`${g}.revealHint`) : t(`${g}.questionHint`)}
        </p>
      </div>

      <DealTable game={game} deal={deal} reveal={reveal} onAnswer={onAnswer} wrapRef={wrapRef} width={tableWidth} />

      <div ref={barRef} className={BAR}>
        <div role="group" aria-label={t("quiz.answers")} inert={reveal} className={cn(PANEL, reveal && PANEL_HIDDEN)}>
          <div className="grid grid-cols-3 gap-2 md:gap-3 short:grid-cols-4">
            {deal.players.map((p, i) => (
              <QuizOption
                key={i}
                name={name(i)}
                onClick={() => onAnswer(i as 0 | 1 | 2)}
                // razz: seven cards don't fit an option, the rows show them
                cards={game === "razz" ? undefined : p.cards.map((c) => <CardChip key={c} code={c} />)}
                wideCards={game === "omaha"}
              />
            ))}
            <button
              type="button"
              onClick={() => onAnswer("split")}
              aria-label={t("quiz.split")}
              className={cn(
                "col-span-3 flex h-10 w-full cursor-pointer items-center justify-center rounded-full border-[1.5px] border-line text-sm font-semibold transition-colors hover:border-ink/50",
                "short:col-span-1 short:h-auto short:min-h-10 short:rounded-lg",
                FOCUS_RING,
              )}
            >
              <span className="short:hidden">{t("quiz.split")}</span>
              <span className="hidden short:inline">{t("quiz.splitShort")}</span>
            </button>
          </div>
        </div>
        <div inert={!reveal} aria-hidden={!reveal || undefined} className={cn(PANEL, !reveal && PANEL_HIDDEN)}>
          <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:gap-5 short:flex-row short:items-center short:gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              <span
                aria-hidden
                className={cn(
                  "mt-px grid size-[22px] flex-none place-items-center rounded-full text-xs font-extrabold",
                  right ? "bg-brand-solid text-brand-foreground" : "bg-destructive text-white",
                )}
              >
                {right ? "✓" : "✕"}
              </span>
              <div className="min-w-0">
                <p className="text-[15px] leading-snug font-bold text-ink">{head}</p>
                {/* short phones: the reason heads «Почему» below instead, so the bar stays one row */}
                <p className="mt-0.5 text-13 leading-snug text-muted-foreground short:max-md:hidden">{reason}</p>
              </div>
            </div>
            <button
              ref={nextRef}
              type="button"
              onClick={next.go}
              className={cn(pill({ tone: "solid" }), "h-11 w-full flex-none border-brand-solid bg-brand-solid md:w-auto md:px-6 short:h-10 short:w-auto short:px-4")}
            >
              {next.short ? (
                <>
                  <span className="short:max-md:hidden">{next.label}</span>
                  <span className="hidden short:max-md:inline">{next.short}</span>
                </>
              ) : (
                next.label
              )}
            </button>
          </div>
        </div>
      </div>

      {reveal && (
        <div className="mt-5 rounded-lg border border-line bg-surface p-4 md:px-[22px] md:py-5">
          <h3 className="text-[15px] font-semibold">{t("quiz.why")}</h3>
          <p className="mt-1 hidden text-13 leading-snug text-muted-foreground short:max-md:block">{reason}</p>
          <div className="mt-3 flex flex-col gap-2">
            {order.map((i) => (
              <div key={i} className="flex flex-wrap items-center gap-1 text-13 text-muted-foreground">
                <b className={cn("w-[58px] font-semibold", winners.includes(i) ? "text-brand-text" : "text-ink")}>{name(i)}</b>
                {deal.players[i].best.cards.map((c) => (
                  <CardChip key={c} code={c} />
                ))}
                {/* phones: the hand on its own line under the cards, never wrapped mid-phrase */}
                <span className="max-md:basis-full max-md:pl-[62px] md:ml-2">
                  {handLine(i)}
                  {winners.includes(i) && <> · {t(split ? "quiz.splitter" : "quiz.winner")}</>}
                </span>
              </div>
            ))}
          </div>
          <Link href={QUIZ_RULES[game]} className={cn("mt-3 inline-block rounded-sm text-13 font-medium text-brand-text hover:underline", FOCUS_RING)}>
            {t(`${g}.rulesLink`)} →
          </Link>
        </div>
      )}
    </>
  );
};
