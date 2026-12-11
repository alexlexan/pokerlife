"use client";

// «Кто выиграл?»: GET /learn/quiz (10 deals with answers, public) and POST /me/quiz (+10 once for the first 10/10;
// the API rebuilds each deal from its id and regrades the answers).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useEffect, useRef } from "react";
import { ApiError, apiFetch, apiFetchWithError } from "@/lib/api";
import { takePendingRun, type QuizState } from "@/lib/learn/quiz-state";
import type { MyPoints, Quiz, QuizResult } from "@/types/api";
import { MY_POINTS_KEY } from "./use-points";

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
  const token = (session as { accessToken?: string } | null)?.accessToken;
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (answers: QuizState["answers"]) =>
      apiFetchWithError<QuizResult>("/me/quiz", token, { method: "POST", body: JSON.stringify({ answers }) }),
    onSuccess: (r) => {
      qc.setQueryData<MyPoints>(MY_POINTS_KEY, (old) => (old ? { ...old, points: r.points } : old));
      void qc.invalidateQueries({ queryKey: MY_POINTS_KEY });
    },
  });
  const errorStatus = m.error ? (m.error instanceof ApiError ? m.error.status : 0) : null;
  return { ...m, signedIn: !!token, errorStatus };
}

/** After Google sign-in: sends the 10/10 a guest finished in this tab (sessionStorage), once. */
export function usePendingQuizClaim() {
  const submit = useSubmitQuiz();
  const { signedIn, mutate } = submit;
  const started = useRef(false);
  useEffect(() => {
    if (!signedIn || started.current) return;
    const run = takePendingRun();
    if (!run) return;
    started.current = true;
    mutate(run);
  }, [signedIn, mutate]);
  return submit;
}
