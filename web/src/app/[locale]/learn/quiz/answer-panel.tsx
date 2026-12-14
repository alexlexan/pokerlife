"use client";

// The answer bar's question panel: the current step's options (deal.steps[picked.length]) — the three players, then
// a split if the step allows one and «Лоу нет» for the hi-lo low (STEP_OPTIONS). Games of several steps (Omaha
// hi-lo) head the options with the step («Кто берёт хай?») and, past the first step, a chip with the answer given
// («Хай: Борис ✎») that steps back to it. Short screens (`short`) put everything in one row, names only.
import { useLocale, useTranslations } from "next-intl";
import { useRef } from "react";
import { CardChip } from "@/components/learn/card-chip";
import { QuizOption } from "@/components/learn/quiz-option";
import { STEP_OPTIONS, type QuizGame } from "@/lib/learn/quiz-games";
import type { Answer, StepAnswer } from "@/lib/learn/quiz-state";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { QuizDeal } from "@/types/api";

/** Short screens: one row — the three players and the extra options. */
const SHORT_COLS = ["short:grid-cols-3", "short:grid-cols-4", "short:grid-cols-5"] as const;

const EXTRA = cn(
  "flex h-10 w-full cursor-pointer items-center justify-center rounded-full border-[1.5px] border-line text-sm font-semibold transition-colors hover:border-ink/50",
  "short:h-auto short:min-h-10 short:rounded-lg",
  FOCUS_RING,
);

type AnswerPanelProps = {
  game: QuizGame;
  deal: QuizDeal;
  /** This deal's answers so far (one per answered step). */
  picked: Answer;
  onAnswer: (a: StepAnswer) => void;
  onBack: () => void;
};

export const AnswerPanel = ({ game, deal, picked, onAnswer, onBack }: AnswerPanelProps) => {
  const t = useTranslations("learn");
  const locale = useLocale() as "ru" | "en";
  // on reveal every step is answered: keep laying out the last one (the panel is hidden, only measured)
  const n = Math.min(picked.length, deal.steps.length - 1);
  const step = deal.steps[n];
  const opts = STEP_OPTIONS[step.key];
  const extras = [opts.split && "split", opts.none && "none"].filter((x): x is "split" | "none" => !!x);
  const multi = deal.steps.length > 1;
  const name = (i: number) => deal.players[i].name[locale];
  const prev = n > 0 ? deal.steps[n - 1] : null;
  const prevPick = picked[n - 1];
  const grid = useRef<HTMLDivElement>(null);

  return (
    <>
      {multi && (
        <div className="mb-2 flex min-h-7 items-center justify-between gap-2 short:mb-1.5">
          <p className="text-sm font-semibold text-ink">{t(`quiz.steps.${step.key as "hi" | "lo"}`)}</p>
          {prev && prevPick !== undefined && (
            <button
              type="button"
              onClick={() => {
                onBack();
                // the chip goes away with the step: keep keyboard focus in the options
                grid.current?.querySelector("button")?.focus();
              }}
              aria-label={t("quiz.changeStep", { key: prev.key })}
              className={cn(
                "inline-flex h-7 flex-none cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-13 font-semibold text-ink transition-colors hover:border-ink/50",
                FOCUS_RING,
              )}
            >
              {t("quiz.pickedStep", { key: prev.key, kind: typeof prevPick === "number" ? "player" : prevPick, name: typeof prevPick === "number" ? name(prevPick) : "" })}
              <span aria-hidden>✎</span>
            </button>
          )}
        </div>
      )}
      <div ref={grid} className={cn("grid grid-cols-3 gap-2 md:gap-3", SHORT_COLS[extras.length])}>
        {deal.players.map((p, i) => (
          <QuizOption
            key={i}
            name={name(i)}
            onClick={() => onAnswer(i as 0 | 1 | 2)}
            // razz: seven cards don't fit an option, the rows show them; stud: the open cards
            cards={game === "razz" ? undefined : p.cards.map((c) => <CardChip key={c} code={c} />)}
            wideCards={p.cards.length > 2}
          />
        ))}
        {extras.length > 0 && (
          <div className={cn("col-span-3 grid gap-2 md:gap-3 short:contents", extras.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
            {extras.map((x) => {
              // the pot's split is «Банк делится поровну»; a half's — «Делят»
              const [full, short] = x === "none" ? [t("quiz.noLow"), t("quiz.noLow")] : multi ? [t("quiz.splitHalf"), t("quiz.splitHalf")] : [t("quiz.split"), t("quiz.splitShort")];
              return (
                <button key={x} type="button" onClick={() => onAnswer(x)} aria-label={full} className={EXTRA}>
                  <span className="short:hidden">{full}</span>
                  <span className="hidden short:inline">{short}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
};
