"use client";

// «Почему» under a revealed deal: each player's five (or open cards), the hand and who won, the winners first. A game
// of one step shows one list; Omaha hi-lo a block per step, «Хай» and «Лоу», each with its reason and, where the
// answer missed, «Ваш ответ: …». Then the link to the rules.
import { useLocale, useTranslations } from "next-intl";
import { CardChip } from "@/components/learn/card-chip";
import { Link } from "@/i18n/navigation";
import { QUIZ_RULES, type QuizGame } from "@/lib/learn/quiz-games";
import { reasonText } from "@/lib/learn/quiz-reason";
import { half, stepHandLine } from "@/lib/learn/quiz-result";
import type { Answer } from "@/lib/learn/quiz-state";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { QuizDeal } from "@/types/api";

type DealWhyProps = {
  game: QuizGame;
  deal: QuizDeal;
  picked: Answer;
  /** The bar's reason line: short phones hide it there and show it here (one-step games). */
  reason: string;
};

export const DealWhy = ({ game, deal, picked, reason }: DealWhyProps) => {
  const t = useTranslations("learn");
  const locale = useLocale() as "ru" | "en";
  const multi = deal.steps.length > 1;

  return (
    <div className="mt-5 rounded-lg border border-line bg-surface p-4 md:px-[22px] md:py-5">
      <h3 className="text-[15px] font-semibold">{t("quiz.why")}</h3>
      {multi ? (
        deal.steps.map((s, k) => (
          <div key={s.key} className={cn("mt-3", k > 0 && "border-t border-line pt-3")}>
            <h4 className="text-sm font-semibold text-ink">{t(`quiz.stepTitle.${s.key as "hi" | "lo"}`)}</h4>
            <p className="mt-0.5 text-13 leading-snug text-muted-foreground">{reasonText(t, s.reason, locale, s.key)}</p>
            {picked[k] !== s.answer && (
              <p className="mt-0.5 text-13 leading-snug text-destructive">
                {t("quiz.yourPickSteps", { pick: half(t, deal, s.key, picked[k], locale) })}
              </p>
            )}
            <StepLines deal={deal} step={k} />
          </div>
        ))
      ) : (
        <>
          <p className="mt-1 hidden text-13 leading-snug text-muted-foreground short:max-md:block">{reason}</p>
          <StepLines deal={deal} step={0} />
        </>
      )}
      <Link href={QUIZ_RULES[game]} className={cn("mt-3 inline-block rounded-sm text-13 font-medium text-brand-text hover:underline", FOCUS_RING)}>
        {t(`quiz.games.${game}.rulesLink`)} →
      </Link>
    </div>
  );
};

/** One step's players: name, cards, hand and the winner's tag. */
const StepLines = ({ deal, step }: { deal: QuizDeal; step: number }) => {
  const t = useTranslations("learn");
  const locale = useLocale() as "ru" | "en";
  const s = deal.steps[step];
  const split = s.winners.length > 1;
  // winners first, as in the frame
  const order = [...s.winners, ...[0, 1, 2].filter((i) => !s.winners.includes(i))];
  const tag =
    s.key === "pot"
      ? t(split ? "quiz.splitter" : "quiz.winner")
      : t("quiz.stepWinner", { key: s.key, split: split ? "yes" : "no", third: deal.players[0].cards.length === 1 ? "yes" : "no" });
  return (
    <div className="mt-3 flex flex-col gap-2">
      {order.map((i) => {
        const line = stepHandLine(t, deal, step, i, locale);
        return (
          <div key={i} className="flex flex-wrap items-center gap-1 text-13 text-muted-foreground">
            <b className={cn("w-[58px] font-semibold", s.winners.includes(i) ? "text-brand-text" : "text-ink")}>{deal.players[i].name[locale]}</b>
            {(s.best[i]?.cards ?? []).map((c) => (
              <CardChip key={c} code={c} />
            ))}
            {/* phones: the hand on its own line under the cards, never wrapped mid-phrase */}
            <span className="max-md:basis-full max-md:pl-[62px] md:ml-2">
              {line}
              {s.winners.includes(i) && <>{line && " · "}{tag}</>}
            </span>
          </div>
        );
      })}
    </div>
  );
};
