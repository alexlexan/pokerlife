"use client";

// «Кто выиграл?»: GET /learn/quiz (10 deals with answers, public) and POST /me/quiz (+10 once for the first 10/10;
// the API rebuilds each deal from its id and regrades the answers).
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { ApiError, apiFetch, apiFetchWithError } from "@/lib/api";
import type { QuizState } from "@/lib/learn/quiz-state";
import type { MyPoints, Quiz, QuizResult } from "@/types/api";
import { MY_ACHIEVEMENTS_KEY } from "@/entities/achievement";
import { MY_POINTS_KEY } from "@/entities/points";

type Answers = QuizState["answers"];

/** Every POST /me/quiz (a finished run, or a guest's run claimed after sign-in) shares this key. */
const QUIZ_SUBMIT_KEY = ["learn", "quiz", "submit"] as const;

const statusOf = (e: unknown) => (e instanceof ApiError ? e.status : 0);

/** Deals of one run. Kept while the page is open (staleTime ∞); dropped on leave (gcTime 0), so a new visit is a new set. */
export function useQuizDeals() {
  return useQuery({
    queryKey: ["learn", "quiz"],
    queryFn: () => apiFetch<Quiz>("/learn/quiz", { cache: "no-store" }),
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
    mutationFn: (answers: Answers) =>
      apiFetchWithError<QuizResult>("/me/quiz", token, { method: "POST", body: JSON.stringify({ answers }) }),
    onSuccess: (r) => {
      qc.setQueryData<MyPoints>(MY_POINTS_KEY, (old) => (old ? { ...old, points: r.points } : old));
      void qc.invalidateQueries({ queryKey: MY_POINTS_KEY });
      void qc.invalidateQueries({ queryKey: MY_ACHIEVEMENTS_KEY });
    },
  });
  const errorStatus = m.error ? statusOf(m.error) : null;
  return { ...m, signedIn: !!token, errorStatus };
}

/**
 * The latest send of the run whose answers start with `firstId`, whoever sent it (the run itself or QuizClaim after
 * a sign-in), so the done screen and the global notice always tell the same story.
 */
export function useRunSubmit(firstId: string | undefined) {
  const states = useMutationState({
    filters: { mutationKey: QUIZ_SUBMIT_KEY },
    select: (m) => m.state,
  });
  const last = states.filter((st) => (st.variables as Answers | undefined)?.[0]?.id === firstId).at(-1);
  return {
    isPending: last?.status === "pending",
    data: last?.status === "success" ? (last.data as QuizResult) : undefined,
    errorStatus: last?.status === "error" ? statusOf(last.error) : null,
  };
}
