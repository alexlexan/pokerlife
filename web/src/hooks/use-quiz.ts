"use client";

// «Кто выиграл?»: GET /learn/quiz (10 random deals with answers, public) and POST /me/quiz (+10 once for the first 10/10).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { apiFetch, apiFetchWithError } from "@/lib/api";
import type { Answer } from "@/lib/learn/quiz-state";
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

/** Sends a finished run; only answered deals go (a timeout has no answer, so the API sees < 10 and no 10/10). */
export function useSubmitQuiz() {
  const { data: session } = useSession();
  const token = (session as { accessToken?: string } | null)?.accessToken;
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (answers: { id: string; answer: Answer | null }[]) =>
      apiFetchWithError<QuizResult>("/me/quiz", token, {
        method: "POST",
        body: JSON.stringify({ answers: answers.filter((a) => a.answer !== null) }),
      }),
    onSuccess: (r) => {
      qc.setQueryData<MyPoints>(MY_POINTS_KEY, (old) => (old ? { ...old, points: r.points } : old));
      void qc.invalidateQueries({ queryKey: MY_POINTS_KEY });
    },
  });
  return { ...m, signedIn: !!token };
}
