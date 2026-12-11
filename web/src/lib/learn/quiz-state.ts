// web/src/lib/learn/quiz-state.ts — «Кто выиграл?» flow: question → reveal → … → done; the bonus line; storage.
import type { QuizDeal, QuizResult } from "@/types/api";

export type Answer = QuizDeal["answer"];
export type QuizReason = QuizDeal["reason"];
export interface QuizState {
  deals: { id: string; answer: Answer }[];
  index: number;
  phase: "question" | "reveal" | "done";
  picked: Answer | null;
  results: boolean[];
  answers: { id: string; answer: Answer }[];
}
export type QuizAction = { type: "answer"; answer: Answer } | { type: "next" };

export const initQuiz = (deals: QuizState["deals"]): QuizState =>
  ({ deals, index: 0, phase: "question", picked: null, results: [], answers: [] });

export function quizReducer(s: QuizState, a: QuizAction): QuizState {
  if (a.type === "answer") {
    if (s.phase !== "question") return s;
    const deal = s.deals[s.index];
    return { ...s, phase: "reveal", picked: a.answer, results: [...s.results, a.answer === deal.answer], answers: [...s.answers, { id: deal.id, answer: a.answer }] };
  }
  if (s.phase !== "reveal") return s;
  return s.index + 1 >= s.deals.length
    ? { ...s, phase: "done" }
    : { ...s, index: s.index + 1, phase: "question", picked: null };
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
const BEST = "pokerlife:quiz:best";
type Answers = QuizState["answers"];

/** A guest's perfect run, kept for the tab until sign-in sends it (once). */
export function savePendingRun(answers: Answers, store: Storage | undefined = globalThis.sessionStorage) {
  try { store?.setItem(PENDING, JSON.stringify(answers)); } catch { /* private mode, quota */ }
}

/** Reads and removes the pending run (so it is sent at most once). */
export function takePendingRun(store: Storage | undefined = globalThis.sessionStorage): Answers | null {
  try {
    const raw = store?.getItem(PENDING);
    if (!raw) return null;
    store!.removeItem(PENDING);
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) && v.every((a) => typeof a?.id === "string" && (a.answer === "split" || [0, 1, 2].includes(a.answer)))
      ? (v as Answers)
      : null;
  } catch {
    return null;
  }
}

export function hasPendingRun(store: Storage | undefined = globalThis.sessionStorage): boolean {
  try { return !!store?.getItem(PENDING); } catch { return false; }
}

/** The best score kept on this device (null = no run finished here yet). */
export function readBest(store: Storage | undefined = globalThis.localStorage): number | null {
  try {
    const raw = store?.getItem(BEST);
    return raw != null && /^\d+$/.test(raw) ? Number(raw) : null;
  } catch {
    return null;
  }
}

/** Keeps the higher of the stored best and `score` (idempotent). */
export function saveBest(score: number, store: Storage | undefined = globalThis.localStorage) {
  const prev = readBest(store);
  try { if (prev === null || score > prev) store?.setItem(BEST, String(score)); } catch { /* private mode */ }
}
