"use client";

// A quiz run: «Кто выиграл?» (hold'em, Omaha, short deck), «Чья рука ниже?» (razz), «Кто ходит первым?» (stud) or
// «Кто что забирает?» (Omaha hi-lo, two steps: the hi, then the lo) — question (step by step) → reveal (the winning
// cards, a one-line reason) → … → done (score, mistakes, +10). No clock. One deal: deal-screen.tsx (the table by game:
// deal-table.tsx); the end: quiz-done.tsx.
// The flow is the pure reducer in lib/learn/quiz-state.ts; guests play too, a signed-in run goes to POST /me/quiz with
// its game, a guest's 10/10 waits in sessionStorage until a sign-in claims it, on any page (components/learn/quiz-claim.tsx).
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useReducer, useRef, useState } from "react";
import { QuizProgress, type QuizSegment } from "@/components/learn/quiz";
import { pill } from "@/components/ui/pill";
import { useQuizDeals, useRunSubmit, useSubmitQuiz } from "@/hooks/use-quiz";
import { track } from "@/shared/lib/analytics";
import type { QuizGame } from "@/lib/learn/quiz-games";
import { reasonText } from "@/lib/learn/quiz-reason";
import { resultHead } from "@/lib/learn/quiz-result";
import { initQuiz, quizReducer, readBest, saveBest, savePendingRun, takePendingRun } from "@/lib/learn/quiz-state";
import type { QuizDeal } from "@/types/api";
import { DealScreen } from "./deal-screen";
import { QuizDone } from "./quiz-done";

type QuizViewProps = { game: QuizGame };

export const QuizView = ({ game }: QuizViewProps) => {
  const t = useTranslations("learn.quiz");
  const q = useQuizDeals(game);
  // «Пройти ещё раз» remounts the run: from then on the new run takes focus (the first one, on page load, does not)
  const [replayed, setReplayed] = useState(false);

  if (q.isPending) return <QuizSkeleton rows={game === "razz" || game === "stud"} />;
  if (q.isError || !q.data.deals.length) {
    return (
      <>
        <p className="mt-16 text-center text-muted-foreground">{t("loadError")}</p>
        <div className="mt-5 flex justify-center">
          <button type="button" className={pill({ tone: "ghost" })} onClick={() => void q.refetch()}>
            {t("again")}
          </button>
        </div>
      </>
    );
  }
  // a new set of deals (Пройти ещё раз → refetch) remounts the run with a fresh state
  return (
    <QuizRun
      key={q.dataUpdatedAt}
      game={game}
      deals={q.data.deals}
      autoFocus={replayed}
      again={() => {
        setReplayed(true);
        void q.refetch();
      }}
      loadingAgain={q.isFetching}
    />
  );
};

type QuizRunProps = { game: QuizGame; deals: QuizDeal[]; autoFocus: boolean; again: () => void; loadingAgain: boolean };

const QuizRun = ({ game, deals, autoFocus, again, loadingAgain }: QuizRunProps) => {
  const t = useTranslations("learn");
  const locale = useLocale();
  const [s, dispatch] = useReducer(quizReducer, deals, (d) => initQuiz(d.map(({ id, steps }) => ({ id, answer: steps.map((st) => st.answer) }))));
  const [review, setReview] = useState<number | null>(null);
  const { mutate, signedIn } = useSubmitQuiz();
  const total = deals.length;
  const done = s.phase === "done";
  const perfect = done && s.results.every(Boolean);
  const score = s.results.filter(Boolean).length;
  // the best score on this device before this run (shown only when there is one); this run counts once it is done
  const [prevBest] = useState(() => readBest(game));
  useEffect(() => {
    if (done) saveBest(game, score);
  }, [done, game, score]);
  // GA4: once per run, signed in or not
  const tracked = useRef(false);
  useEffect(() => {
    if (!done || tracked.current) return;
    tracked.current = true;
    track("quiz_complete", { quiz_id: game, score, total });
  }, [done, game, score, total]);

  // Sending. A run finished signed in is sent at once. A guest's 10/10 is saved for a sign-in; if the sign-in happens
  // while this page is open (another tab), whoever takes the saved run first sends it — this effect or QuizClaim —
  // and the other finds nothing, so it is sent once. The done screen shows that one send (useRunSubmit).
  const finishedAs = useRef<"user" | "guest" | null>(null);
  const sent = useRef(false);
  useEffect(() => {
    if (!done || sent.current) return;
    finishedAs.current ??= signedIn ? "user" : "guest";
    if (finishedAs.current === "user") {
      sent.current = true;
      mutate({ game, answers: s.answers });
    } else if (perfect && !signedIn) {
      savePendingRun(game, s.answers);
    } else if (perfect && signedIn) {
      sent.current = true;
      const run = takePendingRun();
      if (run) mutate(run);
    }
  }, [done, perfect, game, s.answers, signedIn, mutate]);
  const submit = { ...useRunSubmit(s.answers[0]?.id), signedIn };

  // focus: «Дальше» after an answer (the answer bar is replaced), the question after «Дальше», the score at the end
  const questionRef = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const scoreRef = useRef<HTMLHeadingElement>(null);
  const screen = `${s.phase}:${s.index}:${review}`;
  const firstScreen = useRef(screen);
  useEffect(() => {
    // a new deal, the result screen or a review starts at the top (the reveal stays where it is)
    if (s.phase !== "reveal" || review !== null) window.scrollTo({ top: 0 });
    if (screen === firstScreen.current && !autoFocus) return; // no focus jump on page load
    const target = done && review === null ? scoreRef : s.phase === "question" ? questionRef : nextRef;
    target.current?.focus({ preventScroll: true });
  }, [screen, s.phase, done, review, autoFocus]);

  if (done && review === null) {
    return (
      <QuizDone
        game={game}
        deals={deals}
        results={s.results}
        answers={s.answers.map((a) => a.answer)}
        prevBest={prevBest}
        onReview={setReview}
        again={again}
        loadingAgain={loadingAgain}
        submit={submit}
        resend={() => mutate({ game, answers: s.answers })}
        scoreRef={scoreRef}
      />
    );
  }

  const index = review ?? s.index;
  const deal = deals[index];
  const reveal = review !== null || s.phase === "reveal";
  const picked = review !== null ? s.answers[review].answer : s.picked;
  const segments: QuizSegment[] = deals.map((_, i) =>
    i < s.results.length ? (s.results[i] ? "ok" : "no") : i === index ? "cur" : "todo",
  );
  const head = resultHead(t, deal, picked, locale);
  // the bar's line: each step's reason (hi-lo: the hi's, then the lo's); «Почему» has them per step
  const reason = deal.steps.map((st) => reasonText(t, st.reason, locale, st.key)).join(" ");

  return (
    <div>
      <div className="mt-3 md:mt-5">
        <QuizProgress label={t("quiz.progress", { n: index + 1, total })} segments={segments} />
      </div>
      {/* the result, announced once per answer (the visible copy in the bar is not a live region) */}
      <p aria-live="polite" className="sr-only">
        {reveal && review === null ? `${head}. ${reason}` : ""}
      </p>
      <DealScreen
        game={game}
        deal={deal}
        reveal={reveal}
        picked={picked}
        head={head}
        reason={reason}
        onAnswer={(answer) => dispatch({ type: "answer", answer })}
        onBack={() => dispatch({ type: "back" })}
        next={
          review !== null
            ? { label: t("quiz.finish"), go: () => setReview(null) }
            : s.index + 1 >= total
              ? { label: t("quiz.finish"), go: () => dispatch({ type: "next" }) }
              : { label: t("quiz.next"), short: t("quiz.nextShort"), go: () => dispatch({ type: "next" }) }
        }
        questionRef={questionRef}
        nextRef={nextRef}
      />
    </div>
  );
};

/** `rows` — razz and stud lay the hands in rows (razz-rows.tsx), not around the oval. */
const QuizSkeleton = ({ rows }: { rows: boolean }) => (
  <div aria-busy>
    <div className="mt-5 h-6 animate-pulse rounded-full bg-surface-2" />
    <div className="mt-5 h-7 w-2/3 animate-pulse rounded-lg bg-surface-2 md:mx-auto" />
    {rows ? (
      <div className="mx-auto mt-4 mb-5 h-[260px] max-w-[640px] animate-pulse rounded-[28px] bg-surface md:mt-6 md:mb-8 md:h-[300px] md:rounded-[40px]" />
    ) : (
      <div className="mx-auto mt-[52px] mb-[50px] aspect-[2/1] w-[min(100%,max(260px,calc((100svh_-_420px)*2)))] animate-pulse rounded-full bg-surface md:mt-[58px] md:mb-[62px]" />
    )}
    <div className="grid grid-cols-3 gap-2 md:gap-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-14 animate-pulse rounded-lg bg-surface md:h-[60px]" />
      ))}
    </div>
  </div>
);
