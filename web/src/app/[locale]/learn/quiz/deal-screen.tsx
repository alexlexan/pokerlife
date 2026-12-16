"use client";

// One deal of a quiz: the question, the deal (deal-table.tsx, by game), the answer bar stuck to the bottom of the
// screen (above the phone tab bar) so the answers are always in view — the current step's options (answer-panel.tsx)
// — and after the last step the result, the reason, «Дальше» and the breakdown (deal-why.tsx). Short screens
// (`short`, globals.css) get a one-row answer bar without card chips: the table shows the cards. Frames IJ4p7Z0fBH /
// H4DP2isPDv (desktop), T8uv4OHsae / _eeZgZTPCu (mobile).
import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { pill } from "@/components/ui/pill";
import type { QuizGame } from "@/lib/learn/quiz-games";
import type { Answer, StepAnswer } from "@/lib/learn/quiz-state";
import { cn } from "@/lib/utils";
import type { QuizDeal } from "@/types/api";
import { AnswerPanel } from "./answer-panel";
import { DealTable } from "./deal-table";
import { DealWhy } from "./deal-why";
import { useTableFit } from "./use-table-fit";

/** Stuck to the screen bottom; on phones it sits on the tab bar (mobile-tab-bar.tsx, 61 px + the safe area). */
const BAR = cn(
  "sticky bottom-0 z-20 -mx-4 border-t border-line bg-ground/92 backdrop-blur-xl",
  "max-md:bottom-[calc(61px+env(safe-area-inset-bottom))] md:mx-0 md:rounded-t-xl md:border-x",
);
/** A panel of the bar (answers or result); the inactive one is laid out invisibly on top, only to be measured. */
const PANEL = "px-4 pt-2.5 pb-3 md:pt-3 short:pt-2 short:pb-2";
const PANEL_HIDDEN = "invisible pointer-events-none absolute inset-x-0 top-0";

/** Every step answered right (`picked` holds the answers so far, one per step). */
const allRight = (deal: QuizDeal, picked: Answer) => deal.steps.every((st, i) => picked[i] === st.answer);

type DealScreenProps = {
  game: QuizGame;
  deal: QuizDeal;
  reveal: boolean;
  picked: Answer;
  head: string;
  reason: string;
  /** Answers the current step (a seat or row tap answers it too). */
  onAnswer: (a: StepAnswer) => void;
  /** Back to the previous step (games of several steps). */
  onBack: () => void;
  next: { label: string; short?: string; go: () => void };
  questionRef: RefObject<HTMLHeadingElement | null>;
  nextRef: RefObject<HTMLButtonElement | null>;
};

export const DealScreen = ({ game, deal, reveal, picked, head, reason, onAnswer, onBack, next, questionRef, nextRef }: DealScreenProps) => {
  const t = useTranslations("learn");
  const g = `quiz.games.${game}` as const;
  const right = allRight(deal, picked);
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
          <AnswerPanel game={game} deal={deal} picked={picked} onAnswer={onAnswer} onBack={onBack} />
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

      {reveal && <DealWhy game={game} deal={deal} picked={picked} reason={reason} />}
    </>
  );
};
