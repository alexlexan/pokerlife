// web/src/lib/learn/quiz-state.ts — a quiz run of any game: question → reveal → … → done; the bonus line; storage.
import type { QuizDeal, QuizResult } from "@/types/api";
import { isQuizGame, type QuizGame } from "./quiz-games";

/** The answer to one step of a deal (contracts QuizDeal.steps[].answer): a player, a split, or no low. */
export type StepAnswer = QuizDeal["steps"][number]["answer"];
/** A deal's answer: one per step, in order (one for most games; hi and lo for Omaha hi-lo). */
export type Answer = StepAnswer[];
export type QuizReason = QuizDeal["reason"];
export interface QuizState {
  /** The right answer of each deal, per step. */
  deals: { id: string; answer: Answer }[];
  index: number;
  phase: "question" | "reveal" | "done";
  /** This deal's answers so far: fewer than its steps during the question, all of them on reveal. */
  picked: Answer;
  results: boolean[];
  answers: { id: string; answer: Answer }[];
}
/** answer — the current step's answer; back — undo the last step's answer (question only); next — the next deal. */
export type QuizAction = { type: "answer"; answer: StepAnswer } | { type: "back" } | { type: "next" };

export const initQuiz = (deals: QuizState["deals"]): QuizState =>
  ({ deals, index: 0, phase: "question", picked: [], results: [], answers: [] });

export function quizReducer(s: QuizState, a: QuizAction): QuizState {
  if (a.type === "answer") {
    if (s.phase !== "question") return s;
    const deal = s.deals[s.index];
    const picked = [...s.picked, a.answer];
    if (picked.length < deal.answer.length) return { ...s, picked };
    const right = deal.answer.every((x, i) => picked[i] === x);
    return { ...s, phase: "reveal", picked, results: [...s.results, right], answers: [...s.answers, { id: deal.id, answer: picked }] };
  }
  if (a.type === "back") return s.phase === "question" && s.picked.length ? { ...s, picked: s.picked.slice(0, -1) } : s;
  if (s.phase !== "reveal") return s;
  return s.index + 1 >= s.deals.length
    ? { ...s, phase: "done" }
    : { ...s, index: s.index + 1, phase: "question", picked: [] };
}

/** What the +10 line on the done screen says. */
export type BonusState = "guest" | "waiting" | "sending" | "awarded" | "already" | "rejected" | "banned" | "error";

export function bonusState(o: {
  perfect: boolean;
  signedIn: boolean;
  sending: boolean;
  result?: Pick<QuizResult, "perfect" | "awarded">;
  /** HTTP status of a failed POST /me/quiz (0 = network). */
  errorStatus?: number | null;
}): BonusState {
  if (!o.signedIn) return "guest";
  if (o.result?.awarded) return "awarded";
  if (!o.perfect) return "waiting";
  if (o.sending) return "sending";
  if (o.errorStatus != null) return o.errorStatus === 403 ? "banned" : "error";
  if (o.result) return o.result.perfect ? "already" : "rejected";
  return "sending"; // perfect, signed in, the POST is about to go
}

// ---- storage: a guest's 10/10 survives the Google sign-in round trip; the best score stays on the device ----

const PENDING = "pokerlife:quiz:pending";
/** Per game: `pokerlife:quiz:best:<game>`. Hold'em also reads the key from before there were games. */
const BEST = "pokerlife:quiz:best";
const bestKey = (game: QuizGame) => `${BEST}:${game}`;
/** A guest's run can be claimed for an hour; after that it is dropped unsent. */
export const PENDING_TTL_MS = 60 * 60 * 1000;
type Answers = QuizState["answers"];
export type PendingRun = { game: QuizGame; answers: Answers };

/** A guest's perfect run, kept for the tab (sessionStorage) until a sign-in in this tab claims it. */
export function savePendingRun(game: QuizGame, answers: Answers, store: Storage | undefined = globalThis.sessionStorage, now = Date.now()) {
  try { store?.setItem(PENDING, JSON.stringify({ game, answers, savedAt: now })); } catch { /* private mode, quota */ }
}

const isStepAnswer = (a: unknown): a is StepAnswer => a === "split" || a === "none" || a === 0 || a === 1 || a === 2;
/** A stored answer: per step (1–2 of them), or a single answer saved before there were steps (→ one step). */
const storedAnswer = (a: unknown): Answer | null =>
  isStepAnswer(a) ? [a] : Array.isArray(a) && a.length >= 1 && a.length <= 2 && a.every(isStepAnswer) ? a : null;

/**
 * Reads and removes the pending run in one synchronous step, before any POST: the removal is the lock, so of two
 * callers in the tab only the first gets the run, and it is sent at most once. Null when absent, malformed or stale.
 * A run saved before there were games (no `game`) is hold'em; single answers saved before there were steps are read
 * as one-step answers.
 */
export function takePendingRun(store: Storage | undefined = globalThis.sessionStorage, now = Date.now()): PendingRun | null {
  try {
    const raw = store?.getItem(PENDING);
    if (!raw) return null;
    store!.removeItem(PENDING);
    const v = JSON.parse(raw) as { game?: unknown; answers?: unknown; savedAt?: unknown };
    const answers = v?.answers;
    const game = v?.game ?? "holdem";
    if (typeof v?.savedAt !== "number" || now - v.savedAt > PENDING_TTL_MS || now < v.savedAt) return null;
    if (!isQuizGame(game)) return null;
    if (!Array.isArray(answers)) return null;
    const read: Answers = [];
    for (const a of answers as { id?: unknown; answer?: unknown }[]) {
      const answer = storedAnswer(a?.answer);
      if (typeof a?.id !== "string" || !answer) return null;
      read.push({ id: a.id, answer });
    }
    return { game, answers: read };
  } catch {
    return null;
  }
}

/** Drops the pending run (sign-out, a switch of account). */
export function clearPendingRun(store: Storage | undefined = globalThis.sessionStorage) {
  try { store?.removeItem(PENDING); } catch { /* private mode */ }
}

/**
 * What to do with a pending run when the session changes. `prev`/`next`: the signed-in user id, null for a guest,
 * undefined while unknown (page load). Only guest → user (or a page load that is already signed in, i.e. the return
 * from Google) claims it; signing out or switching account drops it, so it is never credited to someone else.
 */
export function claimAction(prev: string | null | undefined, next: string | null): "claim" | "clear" | "none" {
  if (prev && prev !== next) return "clear";
  return next ? "claim" : "none";
}

function readScore(store: Storage | undefined, key: string): number | null {
  try {
    const raw = store?.getItem(key);
    return raw != null && /^\d+$/.test(raw) ? Number(raw) : null;
  } catch {
    return null;
  }
}

/** The best score in `game` kept on this device (null = no run of it finished here yet). */
export function readBest(game: QuizGame, store: Storage | undefined = globalThis.localStorage): number | null {
  const scores = [readScore(store, bestKey(game)), game === "holdem" ? readScore(store, BEST) : null].filter((n) => n !== null);
  return scores.length ? Math.max(...scores) : null;
}

/** Keeps the higher of the stored best and `score` (idempotent). */
export function saveBest(game: QuizGame, score: number, store: Storage | undefined = globalThis.localStorage) {
  const prev = readBest(game, store);
  try { if (prev === null || score > prev) store?.setItem(bestKey(game), String(score)); } catch { /* private mode */ }
}
