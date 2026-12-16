"use client";

// A guest's 10/10 (sessionStorage, lib/learn/quiz-state.ts: the game and the answers) is claimed on whatever page the
// guest signs in, once: takePendingRun removes the run before the POST, so a second caller (QuizRun on the quiz page)
// finds nothing.
// Signing out or switching account drops the run unsent (claimAction). The result shows as a small notice.
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useSubmitQuiz } from "@/hooks/use-quiz";
import { claimAction, clearPendingRun, takePendingRun } from "@/lib/learn/quiz-state";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

export function QuizClaim() {
  const t = useTranslations("learn.quiz");
  const { data: session, status } = useSession();
  const userId = status === "authenticated" ? ((session?.user as { id?: string } | undefined)?.id ?? session?.user?.email ?? "user") : null;
  const { mutate, data, isError, signedIn } = useSubmitQuiz();
  const prev = useRef<string | null | undefined>(undefined);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    if (status === "loading") return;
    const action = claimAction(prev.current, userId);
    prev.current = userId;
    if (action === "clear") clearPendingRun();
    else if (action === "claim" && signedIn) {
      const run = takePendingRun();
      if (run) mutate(run);
    }
  }, [status, userId, signedIn, mutate]);

  const shown = !closed && (data || isError);
  useEffect(() => {
    if (!shown) return;
    const id = setTimeout(() => setClosed(true), 12_000);
    return () => clearTimeout(id);
  }, [shown]);
  if (!shown) return null;

  return (
    <div
      role="status"
      className={cn(
        "fixed inset-x-4 top-[68px] z-50 flex items-start gap-3 rounded-lg border bg-surface px-3.5 py-2.5 text-13 text-ink shadow-[0_10px_30px_rgb(0_0_0/0.25)]",
        "md:right-6 md:left-auto md:w-[400px]",
        data ? "border-live/60" : "border-destructive/60",
      )}
    >
      <p className="min-w-0 flex-1">
        {data ? t(data.awarded ? "claimAwarded" : data.perfect ? "claimAlready" : "claimFailed") : t("claimFailed")}
        {data && <> {t("balance", { points: data.points })}</>}
      </p>
      <button
        type="button"
        onClick={() => setClosed(true)}
        aria-label={t("claimClose")}
        className={cn("-m-1 flex-none cursor-pointer rounded-sm p-1 text-muted-foreground hover:text-ink", FOCUS_RING)}
      >
        ✕
      </button>
    </div>
  );
}
