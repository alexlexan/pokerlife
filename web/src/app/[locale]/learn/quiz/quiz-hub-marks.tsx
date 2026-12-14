"use client";

// A hub card's corner mark: «✓ 10/10» when the signed-in user has passed that game's quiz (GET /me/quizzes),
// otherwise «+10 очков» (a guest always sees the bonus). Nothing while the session or the list is loading, so a
// passed quiz never flashes «+10» first.
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useMyQuizzes } from "@/hooks/use-quiz";
import { quizMark, type QuizGame } from "@/lib/learn/quiz-games";

const CHIP = "rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap tabular-nums shadow-[0_2px_8px_rgb(0_0_0/0.35)]";

type QuizHubMarkProps = { game: QuizGame };

export const QuizHubMark = ({ game }: QuizHubMarkProps) => {
  const t = useTranslations("learn.quiz.hub");
  const { status } = useSession();
  const q = useMyQuizzes();
  const mark = quizMark(game, { loading: status === "loading" || q.isLoading, passed: q.data?.passed });
  if (mark === "none") return null;
  return mark === "passed" ? (
    <span className={`${CHIP} bg-brand-solid text-brand-foreground`}>
      <span aria-hidden>✓ {t("passed")}</span>
      <span className="sr-only">{t("passedLabel")}</span>
    </span>
  ) : (
    // a dark chip, so the amber reads on any felt (as the bet chip of TableSeat)
    <span className={`${CHIP} bg-black/80 text-live`}>{t("bonus")}</span>
  );
};
