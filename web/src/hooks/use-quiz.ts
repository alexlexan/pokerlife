"use client";

// Quizzes by game: GET /learn/quiz?game= (10 deals with answers, public), POST /me/quiz (+10 once per game for the
// first 10/10; the API rebuilds each deal from its id and regrades the answers), GET /me/quizzes (the games passed).
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { ApiError, apiFetch, apiFetchWithError } from "@/lib/api";
import type { PendingRun } from "@/lib/learn/quiz-state";
import type { QuizGame } from "@/lib/learn/quiz-games";
import type { MyPoints, MyQuizzes, Quiz, QuizResult } from "@/types/api";
import { MY_ACHIEVEMENTS_KEY } from "@/entities/achievement";
import { MY_POINTS_KEY } from "@/entities/points";
import { useAccessToken } from "@/shared/api";

/** Every POST /me/quiz (a finished run, or a guest's run claimed after sign-in) shares this key. */
const QUIZ_SUBMIT_KEY = ["learn", "quiz", "submit"] as const;
export const MY_QUIZZES_KEY = ["me", "quizzes"] as const;

const statusOf = (e: unknown) => (e instanceof ApiError ? e.status : 0);

/** Deals of one run. Kept while the page is open (staleTime ∞); dropped on leave (gcTime 0), so a new visit is a new set. */
export function useQuizDeals(game: QuizGame) {
  return useQuery({
    queryKey: ["learn", "quiz", game],
    queryFn: () => apiFetch<Quiz>(`/learn/quiz?game=${game}`, { cache: "no-store" }),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
}

/** Sends a finished run. `errorStatus`: HTTP status of a failed send (0 = network), null otherwise. */
export function useSubmitQuiz() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const qc = useQueryClient();
  const m = useMutation({
    mutationKey: QUIZ_SUBMIT_KEY,
    mutationFn: ({ game, answers }: PendingRun) =>
      apiFetchWithError<QuizResult>("/me/quiz", token, { method: "POST", body: JSON.stringify({ game, answers }) }),
    onSuccess: (r) => {
      qc.setQueryData<MyPoints>(MY_POINTS_KEY, (old) => (old ? { ...old, points: r.points } : old));
      void qc.invalidateQueries({ queryKey: MY_POINTS_KEY });
      void qc.invalidateQueries({ queryKey: MY_ACHIEVEMENTS_KEY });
      void qc.invalidateQueries({ queryKey: MY_QUIZZES_KEY });
    },
  });
  const errorStatus = m.error ? statusOf(m.error) : null;
  return { ...m, signedIn: !!token, errorStatus };
}

/**
 * The latest send of the run whose answers start with `firstId`, whoever sent it (the run itself or QuizClaim after
 * a sign-in), so the done screen and the global notice always tell the same story. Deal ids carry the game's prefix,
 * so runs of different games never match.
 */
export function useRunSubmit(firstId: string | undefined) {
  const states = useMutationState({
    filters: { mutationKey: QUIZ_SUBMIT_KEY },
    select: (m) => m.state,
  });
  const last = states.filter((st) => (st.variables as PendingRun | undefined)?.answers[0]?.id === firstId).at(-1);
  return {
    isPending: last?.status === "pending",
    data: last?.status === "success" ? (last.data as QuizResult) : undefined,
    errorStatus: last?.status === "error" ? statusOf(last.error) : null,
  };
}

/** The games the signed-in user has passed 10/10 (hub marks); idle for a guest. */
export function useMyQuizzes() {
  const token = useAccessToken();
  return useQuery({
    queryKey: MY_QUIZZES_KEY,
    queryFn: () => apiFetchWithError<MyQuizzes>("/me/quizzes", token, { cache: "no-store" }),
    enabled: !!token,
  });
}
