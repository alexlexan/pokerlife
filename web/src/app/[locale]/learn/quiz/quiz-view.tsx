"use client";

// «Кто выиграл?» — frames IJ4p7Z0fBH / H4DP2isPDv / SVhVggQ6cc (desktop), T8uv4OHsae / _eeZgZTPCu / sDcF4XDeO3 (mobile).
// question → reveal (the winner's five, a one-line reason) → … → done (score, mistakes, +10). No clock.
// The answers live in a bar stuck to the bottom of the screen (above the phone tab bar), so they are always in view;
// a tap on a seat answers too. After an answer the bar shows the result, the reason and «Дальше».
// The table is sized from the measured bar (useTableFit): it shrinks with the window height so the bar never covers a
// seat, in the question and in the reveal (both panels are measured, the taller one counts, so nothing jumps).
// Short screens (`short`, globals.css) get a one-row answer bar without card chips: the table shows the cards.
// The flow is the pure reducer in lib/learn/quiz-state.ts; guests play too, a signed-in run goes to POST /me/quiz,
// a guest's 10/10 waits in sessionStorage until a sign-in claims it, on any page (components/learn/quiz-claim.tsx).
import { goToSignIn } from "@/shared/api";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, type RefObject } from "react";
import { CardChip } from "@/components/learn/card-chip";
import { PokerTable } from "@/components/learn/poker-table";
import { QuizProgress, type QuizSegment } from "@/components/learn/quiz";
import { QuizOption } from "@/components/learn/quiz-option";
import { pill } from "@/components/ui/pill";
import type { CardSpec, Seat } from "@/content/learn/types";
import { useQuizDeals, useRunSubmit, useSubmitQuiz } from "@/hooks/use-quiz";
import { Link } from "@/i18n/navigation";
import { reasonText } from "@/lib/learn/quiz-reason";
import { bonusState, initQuiz, quizReducer, readBest, saveBest, savePendingRun, takePendingRun, type Answer } from "@/lib/learn/quiz-state";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { QuizDeal } from "@/types/api";

/** Stuck to the screen bottom; on phones it sits on the tab bar (mobile-tab-bar.tsx, 61 px + the safe area). */
const BAR = cn(
  "sticky bottom-0 z-20 -mx-4 border-t border-line bg-ground/92 backdrop-blur-xl",
  "max-md:bottom-[calc(61px+env(safe-area-inset-bottom))] md:mx-0 md:rounded-t-xl md:border-x",
);
/** A panel of the bar (answers or result); the inactive one is laid out invisibly on top, only to be measured. */
const PANEL = "px-4 pt-2.5 pb-3 md:pt-3 short:pt-2 short:pb-2";
const PANEL_HIDDEN = "invisible pointer-events-none absolute inset-x-0 top-0";
/** The narrowest table: below it the side seats would touch the top one. */
const TABLE_MIN = 260;

/**
 * Width for the table so that it, its seats and the stuck bar all fit the screen at the top of the page, and the
 * bar's height as `scroll-padding-bottom`, so keyboard focus never lands under it. Measured, not guessed: the bar's
 * two panels (the taller counts), its offset above the phone tab bar, the table's own top and margins.
 */
function useTableFit() {
  const wrap = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  const fit = useCallback(() => {
    const w = wrap.current, b = bar.current;
    const table = w?.firstElementChild as HTMLElement | null;
    if (!w || !b || !table) return;
    const panels = [...b.children].map((c) => (c as HTMLElement).offsetHeight);
    const barH = Math.max(...panels) + b.offsetHeight - b.clientHeight; // + the border
    const barBottom = parseFloat(getComputedStyle(b).bottom) || 0;
    const cs = getComputedStyle(table);
    const top = w.getBoundingClientRect().top + window.scrollY;
    const room = window.innerHeight - top - parseFloat(cs.marginTop) - parseFloat(cs.marginBottom) - barH - barBottom - 8;
    setWidth(Math.max(TABLE_MIN, Math.floor(room * 2)));
    document.documentElement.style.scrollPaddingBottom = `${barH + barBottom + 8}px`;
  }, []);
  useLayoutEffect(() => {
    fit();
    const ro = new ResizeObserver(fit);
    if (bar.current) for (const c of bar.current.children) ro.observe(c);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
      document.documentElement.style.scrollPaddingBottom = "";
    };
  }, [fit]);
  return { wrapRef: wrap, barRef: bar, width };
}

export function QuizView() {
  const t = useTranslations("learn.quiz");
  const q = useQuizDeals("holdem");
  // «Пройти ещё раз» remounts the run: from then on the new run takes focus (the first one, on page load, does not)
  const [replayed, setReplayed] = useState(false);

  if (q.isPending) return <QuizSkeleton />;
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
      deals={q.data.deals}
      autoFocus={replayed}
      again={() => {
        setReplayed(true);
        void q.refetch();
      }}
      loadingAgain={q.isFetching}
    />
  );
}

function QuizRun({ deals, autoFocus, again, loadingAgain }: { deals: QuizDeal[]; autoFocus: boolean; again: () => void; loadingAgain: boolean }) {
  const t = useTranslations("learn");
  const locale = useLocale();
  const [s, dispatch] = useReducer(quizReducer, deals, (d) => initQuiz(d.map(({ id, answer }) => ({ id, answer }))));
  const [review, setReview] = useState<number | null>(null);
  const { mutate, signedIn } = useSubmitQuiz();
  const total = deals.length;
  const done = s.phase === "done";
  const perfect = done && s.results.every(Boolean);
  const score = s.results.filter(Boolean).length;
  // the best score on this device before this run (shown only when there is one); this run counts once it is done
  const [prevBest] = useState(() => readBest("holdem"));
  useEffect(() => {
    if (done) saveBest("holdem", score);
  }, [done, score]);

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
      mutate({ game: "holdem", answers: s.answers });
    } else if (perfect && !signedIn) {
      savePendingRun("holdem", s.answers);
    } else if (perfect && signedIn) {
      sent.current = true;
      const run = takePendingRun();
      if (run) mutate(run);
    }
  }, [done, perfect, s.answers, signedIn, mutate]);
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
        deals={deals}
        results={s.results}
        answers={s.answers.map((a) => a.answer)}
        prevBest={prevBest}
        onReview={setReview}
        again={again}
        loadingAgain={loadingAgain}
        submit={submit}
        resend={() => mutate({ game: "holdem", answers: s.answers })}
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
  const reason = reasonText(t, deal.reason, locale);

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
        deal={deal}
        reveal={reveal}
        picked={picked}
        head={head}
        reason={reason}
        onAnswer={(answer) => dispatch({ type: "answer", answer })}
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
}

type T = ReturnType<typeof useTranslations<"learn">>;

function resultHead(t: T, deal: QuizDeal, picked: Answer | null, locale: string) {
  const right = picked === deal.answer;
  if (deal.answer === "split") return t(right ? "quiz.correctSplit" : "quiz.wrongSplit");
  return t(right ? "quiz.correct" : "quiz.wrong", { name: deal.players[deal.answer].name[locale as "ru" | "en"] });
}

function DealScreen({
  deal,
  reveal,
  picked,
  head,
  reason,
  onAnswer,
  next,
  questionRef,
  nextRef,
}: {
  deal: QuizDeal;
  reveal: boolean;
  picked: Answer | null;
  head: string;
  reason: string;
  onAnswer: (a: Answer) => void;
  next: { label: string; short?: string; go: () => void };
  questionRef: RefObject<HTMLHeadingElement | null>;
  nextRef: RefObject<HTMLButtonElement | null>;
}) {
  const t = useTranslations("learn");
  const locale = useLocale() as "ru" | "en";
  const winners = deal.winners;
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
  // winners first in the breakdown, as in the frame
  const order = [...winners, ...[0, 1, 2].filter((i) => !winners.includes(i))];
  const { wrapRef, barRef, width: tableWidth } = useTableFit();

  return (
    <>
      {/* short phones: the question is read out but not shown (the bar's answers ask it), so the table gets the room */}
      <div className="mt-3 md:mt-5 md:text-center short:max-md:mt-0">
        <h2 ref={questionRef} tabIndex={-1} className="text-xl leading-tight outline-none md:text-[28px] short:md:text-2xl short:max-md:sr-only">
          {t("quiz.question")}
        </h2>
        <p className="mt-1 text-13 text-muted-foreground max-md:hidden md:text-sm short:hidden">
          {reveal ? t("quiz.revealHint") : t("quiz.questionHint")}
        </p>
      </div>

      {/* the table shrinks with the window height so the bar never covers a seat (useTableFit) */}
      <div ref={wrapRef} className="mx-auto max-w-full" style={{ width: tableWidth ?? undefined }}>
        <PokerTable
          wide
          className="mt-[52px] mb-[50px] md:mt-[58px] md:mb-[62px] short:mt-[46px] short:mb-[44px]"
          street={t("quiz.street")}
          board={deal.board.map((c) => cardState(c, false))}
          seats={seats}
          onSeat={reveal ? undefined : (pos) => onAnswer(deal.players.findIndex((p) => p.seat === pos) as 0 | 1 | 2)}
        />
      </div>

      <div ref={barRef} className={BAR}>
        <div role="group" aria-label={t("quiz.answers")} inert={reveal} className={cn(PANEL, reveal && PANEL_HIDDEN)}>
          <div className="grid grid-cols-3 gap-2 md:gap-3 short:grid-cols-4">
            {deal.players.map((p, i) => (
              <QuizOption
                key={i}
                name={name(i)}
                onClick={() => onAnswer(i as 0 | 1 | 2)}
                cards={p.cards.map((c) => (
                  <CardChip key={c} code={c} />
                ))}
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
                  {hand(i).toLocaleLowerCase(locale)}
                  {winners.includes(i) && <> · {t(split ? "quiz.splitter" : "quiz.winner")}</>}
                </span>
              </div>
            ))}
          </div>
          <Link href="/learn/hand-rankings" className={cn("mt-3 inline-block rounded-sm text-13 font-medium text-brand-text hover:underline", FOCUS_RING)}>
            {t("quiz.repeatHands")} →
          </Link>
        </div>
      )}
    </>
  );
}

function QuizDone({
  deals,
  results,
  answers,
  prevBest,
  onReview,
  again,
  loadingAgain,
  submit,
  resend,
  scoreRef,
}: {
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
}) {
  const t = useTranslations("learn.quiz");
  const locale = useLocale() as "ru" | "en";
  const total = deals.length;
  const n = results.filter(Boolean).length;
  const perfect = n === total;
  const line = perfect ? t("scorePerfect") : n === total - 1 ? t("scoreAlmost", { n }) : t("scoreTry", { n });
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
      <span className="eyebrow max-md:hidden">{t("done")}</span>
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
            const w = d.winners;
            const a = answers[i];
            const pick = a === "split" ? t("yourPickSplit") : t("yourPick", { name: d.players[a].name[locale] });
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
    <div aria-busy>
      <div className="mt-5 h-6 animate-pulse rounded-full bg-surface-2" />
      <div className="mt-5 h-7 w-2/3 animate-pulse rounded-lg bg-surface-2 md:mx-auto" />
      <div className="mx-auto mt-[52px] mb-[50px] aspect-[2/1] w-[min(100%,max(260px,calc((100svh_-_420px)*2)))] animate-pulse rounded-full bg-surface md:mt-[58px] md:mb-[62px]" />
      <div className="grid grid-cols-3 gap-2 md:gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-surface md:h-[60px]" />
        ))}
      </div>
    </div>
  );
}
