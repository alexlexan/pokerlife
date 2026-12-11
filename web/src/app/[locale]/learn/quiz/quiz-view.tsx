"use client";

// «Кто выиграл?» — frames IJ4p7Z0fBH / H4DP2isPDv / SVhVggQ6cc (desktop), T8uv4OHsae / _eeZgZTPCu / sDcF4XDeO3 (mobile).
// question (15 s, timeout = wrong) → reveal (each player's best five and hand) → … → done (score, mistakes, +10).
// The flow is the pure reducer in lib/learn/quiz-state.ts; guests play too, only a signed-in run is sent to POST /me/quiz.
import { signIn } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useReducer, useRef, useState, type Dispatch, type ReactNode } from "react";
import { CardChip } from "@/components/learn/card-chip";
import { PokerTable } from "@/components/learn/poker-table";
import { QuizProgress, type QuizSegment } from "@/components/learn/quiz";
import { QuizOption, type QuizOptionState } from "@/components/learn/quiz-option";
import { pill } from "@/components/ui/pill";
import type { CardSpec, Seat } from "@/content/learn/types";
import { useQuizDeals, useSubmitQuiz } from "@/hooks/use-quiz";
import { Link } from "@/i18n/navigation";
import { initQuiz, quizReducer, winnersOf, type Answer, type QuizAction } from "@/lib/learn/quiz-state";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { QuizDeal } from "@/types/api";

export const QUIZ_SECONDS = 15;
const WRAP = "mx-auto w-full max-w-[880px] px-4 pt-4 pb-16 md:px-0 md:pt-7 md:pb-20";

export function QuizView() {
  const t = useTranslations("learn.quiz");
  const q = useQuizDeals();

  if (q.isPending) return <QuizSkeleton />;
  if (q.isError || !q.data.deals.length) {
    return (
      <div className={WRAP}>
        <QuizTopBar />
        <p className="mt-16 text-center text-muted-foreground">{t("loadError")}</p>
        <div className="mt-5 flex justify-center">
          <button type="button" className={pill({ tone: "ghost" })} onClick={() => void q.refetch()}>
            {t("again")}
          </button>
        </div>
      </div>
    );
  }
  // a new set of deals (Пройти ещё раз → refetch) remounts the run with a fresh state
  return <QuizRun key={q.dataUpdatedAt} deals={q.data.deals} again={() => void q.refetch()} loadingAgain={q.isFetching} />;
}

function QuizRun({ deals, again, loadingAgain }: { deals: QuizDeal[]; again: () => void; loadingAgain: boolean }) {
  const t = useTranslations("learn.quiz");
  const [s, dispatch] = useReducer(quizReducer, deals, (d) => initQuiz(d.map(({ id, answer }) => ({ id, answer }))));
  const [review, setReview] = useState<number | null>(null);
  const submit = useSubmitQuiz();
  const { mutate, signedIn } = submit;
  const sent = useRef(false);

  useEffect(() => {
    if (s.phase !== "done" || !signedIn || sent.current) return;
    sent.current = true;
    mutate(s.answers);
  }, [s.phase, s.answers, signedIn, mutate]);

  // a new deal, the result screen or a review starts at the top (the reveal stays where the answer was clicked)
  const done = s.phase === "done";
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [s.index, done, review]);

  const total = deals.length;

  if (s.phase === "done" && review === null) {
    return (
      <div className={WRAP}>
        <QuizTopBar />
        <QuizDone
          deals={deals}
          results={s.results}
          answers={s.answers.map((a) => a.answer)}
          onReview={setReview}
          again={again}
          loadingAgain={loadingAgain}
          signedIn={signedIn}
          result={submit.data}
          sending={submit.isPending}
          failed={submit.isError}
        />
      </div>
    );
  }

  const index = review ?? s.index;
  const segments: QuizSegment[] = deals.map((_, i) =>
    i < s.results.length ? (s.results[i] ? "ok" : "no") : i === index ? "cur" : "todo",
  );
  const label = t("progress", { n: index + 1, total });

  return (
    <div className={WRAP}>
      <QuizTopBar />
      <div className="mt-4 md:mt-6">
        {s.phase === "question" ? (
          <CountdownProgress key={s.index} label={label} segments={segments} dispatch={dispatch} />
        ) : (
          <QuizProgress label={label} segments={segments} seconds={null} />
        )}
      </div>
      <DealScreen
        deal={deals[index]}
        phase={review !== null ? "reveal" : s.phase === "question" ? "question" : "reveal"}
        picked={review !== null ? s.answers[review].answer : s.picked}
        onAnswer={(answer) => dispatch({ type: "answer", answer })}
        next={
          review !== null
            ? { label: t("finish"), go: () => setReview(null) }
            : { label: s.index + 1 >= total ? t("finish") : t("next"), go: () => dispatch({ type: "next" }) }
        }
      />
    </div>
  );
}

/** The progress bar while a question is open: owns the 15 s countdown, so it stops on reveal (unmount) and on leave. */
function CountdownProgress({ label, segments, dispatch }: { label: string; segments: QuizSegment[]; dispatch: Dispatch<QuizAction> }) {
  const t = useTranslations("learn.quiz");
  const [left, setLeft] = useState(QUIZ_SECONDS);
  useEffect(() => {
    const end = Date.now() + QUIZ_SECONDS * 1000;
    const id = window.setInterval(() => {
      const n = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(n);
      if (n === 0) {
        window.clearInterval(id);
        dispatch({ type: "timeout" });
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [dispatch]);
  return <QuizProgress label={label} segments={segments} seconds={left} secondsLabel={t("seconds", { n: left })} />;
}

function QuizTopBar() {
  const t = useTranslations("learn");
  const link = cn("rounded-sm hover:text-ink", FOCUS_RING);
  return (
    <>
      <div className="flex items-center justify-between text-13 text-muted-foreground max-md:hidden">
        <nav aria-label={t("breadcrumb")}>
          <Link href="/learn" className={link}>
            {t("title")}
          </Link>
          <span aria-hidden className="mx-1.5 opacity-50">/</span>
          <span aria-current="page" className="text-ink">
            {t("quiz.title")}
          </span>
        </nav>
        <Link href="/learn" className={link}>
          {t("quiz.exit")} ✕
        </Link>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center text-sm text-muted-foreground md:hidden">
        <Link href="/learn" className={cn(link, "justify-self-start")}>
          ✕ {t("quiz.exitShort")}
        </Link>
        <b className="font-display text-[15px] font-bold text-ink">{t("quiz.shortTitle")}</b>
        <Link href="/learn/hand-rankings" className={cn(link, "justify-self-end")}>
          {t("quiz.rules")}
        </Link>
      </div>
    </>
  );
}

function DealScreen({
  deal,
  phase,
  picked,
  onAnswer,
  next,
}: {
  deal: QuizDeal;
  phase: "question" | "reveal";
  picked: Answer | null;
  onAnswer: (a: Answer) => void;
  next: { label: string; go: () => void };
}) {
  const t = useTranslations("learn");
  const locale = useLocale() as "ru" | "en";
  const reveal = phase === "reveal";
  const winners = winnersOf(deal);
  const split = deal.answer === "split";
  const name = (i: number) => deal.players[i].name[locale];
  const hand = (i: number) => t(`hand.${deal.players[i].best.category}`);
  const win = new Set(reveal ? winners.flatMap((i) => deal.players[i].best.cards) : []);
  const cardState = (c: string, hole: boolean, i?: number): CardSpec => {
    if (!reveal) return c;
    if (hole) return winners.includes(i!) && win.has(c) ? { c, state: "win" } : c;
    return { c, state: win.has(c) ? "win" : "dim" };
  };

  const seats: Seat[] = deal.players.map((p, i) => ({
    pos: p.seat as Seat["pos"],
    name: name(i),
    stack: reveal ? hand(i).toLocaleLowerCase(locale) : t("quiz.allIn"),
    marker: p.marker ?? undefined,
    state: reveal && winners.includes(i) ? "winner" : "normal",
    cards: p.cards.map((c) => cardState(c, true, i)),
  }));

  const right = picked === deal.answer;
  const head = !reveal
    ? t("quiz.question")
    : split
      ? t(picked === null ? "quiz.timeoutSplit" : right ? "quiz.correctSplit" : "quiz.wrongSplit")
      : t(picked === null ? "quiz.timeout" : right ? "quiz.correct" : "quiz.wrong", { name: name(winners[0]) });

  const optionState = (i: number): QuizOptionState => {
    if (!reveal) return "idle";
    if (winners.includes(i)) return picked === i ? "correct" : split && picked === "split" ? "correct" : "reveal";
    return picked === i ? "wrong" : "idle";
  };
  const splitState: QuizOptionState = !reveal ? "idle" : split ? (picked === "split" ? "correct" : "reveal") : picked === "split" ? "wrong" : "idle";
  // winners first in the breakdown, as in the frame
  const order = [...winners, ...[0, 1, 2].filter((i) => !winners.includes(i))];

  return (
    <>
      <div
        className={cn(
          "mt-5 md:mt-7 md:text-center",
          reveal && "flex items-start gap-3 max-md:rounded-lg max-md:border max-md:p-3.5 md:block",
          reveal && (right ? "max-md:border-brand/50 max-md:bg-brand/10" : "max-md:border-destructive/50 max-md:bg-destructive/10"),
        )}
        aria-live="polite"
      >
        {reveal && (
          <span
            aria-hidden
            className={cn(
              "grid size-[26px] flex-none place-items-center rounded-full text-sm font-extrabold md:hidden",
              right ? "bg-brand text-brand-foreground" : "bg-destructive text-white",
            )}
          >
            {right ? "✓" : "✕"}
          </span>
        )}
        <div>
          <h1 className={cn("text-2xl leading-tight md:text-[30px]", reveal && "max-md:font-sans max-md:text-[15px] max-md:font-bold")}>
            {head}
          </h1>
          <p className={cn("mt-1.5 text-sm text-muted-foreground md:mt-2 md:text-[15px]", reveal && "max-md:mt-0.5 max-md:text-13")}>
            {reveal ? t("quiz.revealHint") : t("quiz.questionHint")}
          </p>
        </div>
      </div>

      <div className="md:px-[90px]">
        <PokerTable street={t("quiz.street")} board={deal.board.map((c) => cardState(c, false))} seats={seats} />
      </div>

      <div className="grid gap-2.5 md:mt-2 md:grid-cols-3 md:gap-3">
        {deal.players.map((p, i) => (
          <QuizOption
            key={i}
            state={optionState(i)}
            name={name(i)}
            hand={hand(i)}
            disabled={reveal}
            onClick={() => onAnswer(i as 0 | 1 | 2)}
            cards={p.cards.map((c) => (
              <CardChip key={c} code={c} />
            ))}
          />
        ))}
      </div>
      <div className="mt-3 flex justify-center">
        <button
          type="button"
          disabled={reveal}
          onClick={() => onAnswer("split")}
          className={cn(
            "inline-flex h-10 items-center gap-2 rounded-full border-[1.5px] border-line px-[18px] text-sm font-semibold transition-colors enabled:hover:border-ink/50",
            FOCUS_RING,
            splitState === "correct" && "border-brand bg-brand/12",
            splitState === "wrong" && "border-destructive bg-destructive/12",
            splitState === "reveal" && "border-dashed border-brand",
          )}
        >
          {t("quiz.split")}
          {splitState !== "idle" && (
            <span aria-hidden className={splitState === "wrong" ? "text-destructive" : "text-brand"}>
              {splitState === "wrong" ? "✕" : "✓"}
            </span>
          )}
        </button>
      </div>
      {!reveal && <p className="mt-3 text-center text-xs text-muted-foreground md:hidden">{t("quiz.bonusNote")}</p>}

      {reveal && (
        <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-start md:gap-5">
          <div className="flex-1 rounded-lg border border-line bg-surface p-4 md:px-[22px] md:py-5">
            <b className="text-[15px] font-semibold max-md:hidden">{t("quiz.why")}</b>
            <span className="eyebrow md:hidden">{t("quiz.breakdown")}</span>
            <div className="mt-3 flex flex-col gap-2">
              {order.map((i) => (
                <div key={i} className="flex flex-wrap items-center gap-1 text-13 text-muted-foreground">
                  <b className={cn("w-[58px] font-semibold", winners.includes(i) ? "text-brand" : "text-ink")}>{name(i)}</b>
                  {deal.players[i].best.cards.map((c) => (
                    <CardChip key={c} code={c} />
                  ))}
                  <span className="ml-2">
                    {hand(i).toLocaleLowerCase(locale)}
                    {winners.includes(i) && <> · {t(split ? "quiz.splitter" : "quiz.winner")}</>}
                  </span>
                </div>
              ))}
            </div>
            <Link href="/learn/hand-rankings" className={cn("mt-3 inline-block rounded-sm text-13 font-medium text-brand hover:underline", FOCUS_RING)}>
              {t("quiz.repeatHands")} →
            </Link>
          </div>
          <button type="button" onClick={next.go} className={cn(pill({ tone: "solid" }), "h-12 w-full md:h-[46px] md:w-auto")}>
            {next.label}
          </button>
        </div>
      )}
    </>
  );
}

function QuizDone({
  deals,
  results,
  answers,
  onReview,
  again,
  loadingAgain,
  signedIn,
  result,
  sending,
  failed,
}: {
  deals: QuizDeal[];
  results: boolean[];
  answers: (Answer | null)[];
  onReview: (i: number) => void;
  again: () => void;
  loadingAgain: boolean;
  signedIn: boolean;
  result?: { perfect: boolean; awarded: boolean };
  sending: boolean;
  /** POST /me/quiz failed (network, 403…): the bonus was not credited. */
  failed: boolean;
}) {
  const t = useTranslations("learn.quiz");
  const locale = useLocale() as "ru" | "en";
  const total = deals.length;
  const n = results.filter(Boolean).length;
  const perfect = n === total;
  const line = perfect ? t("scorePerfect") : n === total - 1 ? t("scoreAlmost", { n }) : t("scoreTry", { n });
  const mistakes = results.flatMap((ok, i) => (ok ? [] : [i]));

  let bonus: ReactNode;
  if (!signedIn) {
    bonus = (
      <div className="mt-6 flex flex-col items-center gap-3">
        <p className="text-sm text-muted-foreground">{t("signIn")}</p>
        <button type="button" className={pill({ tone: "ghost", size: "sm" })} onClick={() => signIn("google")}>
          {t("signInCta")}
        </button>
      </div>
    );
  } else {
    const got = result?.awarded;
    const note = got
      ? t("bonusAwarded")
      : !perfect
        ? t("bonusWaiting")
        : sending
          ? "…"
          : failed
            ? t("bonusError")
            : result?.perfect
              ? t("bonusAlready")
              : result
                ? t("bonusRejected")
                : t("bonusWaiting");
    const bad = perfect && !sending && (failed || (result && !result.perfect));
    bonus = (
      <div
        className={cn(
          "mt-6 inline-flex items-center gap-3 rounded-full border px-4 py-2.5 md:px-[22px] md:py-3.5",
          got ? "border-live bg-live/12" : bad ? "border-dashed border-destructive/55" : "border-dashed border-live/55",
        )}
        role={bad ? "alert" : undefined}
      >
        <span aria-hidden className={cn("size-5 rounded-full border-2 border-live", got ? "bg-live" : "opacity-60")} />
        <b className="font-display text-base text-live md:text-lg">{t("bonus")}</b>
        <span className="text-13 text-muted-foreground md:text-sm">{note}</span>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[720px] pt-8 text-center md:pt-12">
      <span className="eyebrow max-md:hidden">{t("done")}</span>
      <span className="eyebrow md:hidden">{t("result")}</span>
      <h1 className="mt-3.5 text-[56px] leading-none md:text-[64px]">{t("score", { n, total })}</h1>
      <p className="mt-3 text-[15px] text-muted-foreground md:text-base">{line}</p>
      {bonus}

      <div className="mt-6 flex flex-wrap justify-center gap-1.5">
        {results.map((ok, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onReview(i)}
            aria-label={t("dealN", { n: i + 1 })}
            className={cn(
              "grid size-8 place-items-center rounded-[10px] text-13 font-bold transition-opacity hover:opacity-85 md:size-9",
              FOCUS_RING,
              ok ? "bg-brand text-brand-foreground" : "text-destructive shadow-[inset_0_0_0_1.5px_var(--destructive)]",
            )}
          >
            {i + 1}
          </button>
        ))}
      </div>

      {mistakes.length > 0 && (
        <div className="mt-7 text-left">
          <b className="text-[15px] font-semibold">{t("mistakes")}</b>
          {mistakes.map((i) => {
            const d = deals[i];
            const w = winnersOf(d);
            const a = answers[i];
            const pick =
              a === null ? t("yourPickNone") : a === "split" ? t("yourPickSplit") : t("yourPick", { name: d.players[a].name[locale] });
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
                <span className="flex w-[66px] flex-none gap-[3px] max-md:hidden">
                  {d.players[w[0]].cards.map((c) => (
                    <CardChip key={c} code={c} />
                  ))}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block text-sm font-semibold">
                    {t("dealN", { n: i + 1 })} ·{" "}
                    {d.answer === "split" ? t("missSplit") : t("missWinner", { name: d.players[w[0]].name[locale] })}
                  </b>
                  <span className="mt-0.5 block text-13 text-muted-foreground">{pick}</span>
                </span>
                <span className="flex-none text-13 font-semibold text-brand">{t("review")}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-8 flex flex-col justify-center gap-3 md:flex-row">
        <button type="button" disabled={loadingAgain} onClick={again} className={cn(pill({ tone: "solid" }), "h-12 px-6 text-[15px]")}>
          {t("again")}
        </button>
        <Link href="/learn/hand-rankings" className={cn(pill({ tone: "ghost" }), "h-12 px-6 text-[15px]")}>
          {t("repeatHands")}
        </Link>
      </div>
      <p className="mt-3.5 text-xs text-muted-foreground">{t("bonusNote")}</p>
    </div>
  );
}

function QuizSkeleton() {
  return (
    <div className={WRAP} aria-busy>
      <QuizTopBar />
      <div className="mt-6 h-8 animate-pulse rounded-full bg-surface-2" />
      <div className="mx-auto mt-8 h-8 w-2/3 animate-pulse rounded-lg bg-surface-2" />
      <div className="mt-[62px] mb-[70px] aspect-[1.15/1] animate-pulse rounded-[46%/50%] bg-surface md:mx-[90px] md:aspect-[2/1] md:rounded-full" />
      <div className="grid gap-2.5 md:grid-cols-3 md:gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-lg bg-surface" />
        ))}
      </div>
    </div>
  );
}
