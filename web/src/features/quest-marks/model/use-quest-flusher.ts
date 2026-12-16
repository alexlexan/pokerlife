"use client";
// Sends queued marks: on load (what the last visit left), right after a new mark, and every 20 s while the tab is
// visible. After an answer my quests get the new counters at once (cards, plates, the trackers' list) and my
// quests are refetched, my achievements when a mark counted; points and the points history («Ачивка: …» on /me) too
// when a tier paid.
import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { MY_ACHIEVEMENTS_KEY, MY_QUESTS_KEY } from "@/entities/achievement";
import { MY_POINTS_HISTORY_KEY, MY_POINTS_KEY } from "@/entities/points";
import { useAccessToken } from "@/shared/api";
import type { MyQuests, QuestMarkResult } from "@/types/api";
import { tokenAccount } from "../lib/account";
import { MARK_EVENT, flushMarks } from "./store";

const FLUSH_MS = 20_000;

/** My taken quests after the answers: a quest no longer taken (dropped elsewhere, finished) leaves the list. */
const applyResults = (old: MyQuests | undefined, results: QuestMarkResult[]): MyQuests | undefined => {
  if (!old) return old;
  const gone = new Set(results.filter((r) => r.status === "not_taken" || r.status === "finished").map((r) => r.key));
  const last = new Map(results.map((r) => [r.key, r]));
  return {
    taken: old.taken
      .filter((q) => !gone.has(q.key))
      .map((q) => {
        const r = last.get(q.key);
        return r ? { ...q, progress: r.progress, tier: r.tier, target: r.target, today: r.today } : q;
      }),
  };
};

/** After an answer: my quests; my achievements when a mark counted (the key prefixes several queries: not on every
 *  flush); points and the points history when a tier paid. */
export const refreshAfterMarks = (qc: QueryClient, results: readonly Pick<QuestMarkResult, "points" | "status">[]) => {
  if (results.some((r) => r.status === "counted")) void qc.invalidateQueries({ queryKey: MY_ACHIEVEMENTS_KEY });
  void qc.invalidateQueries({ queryKey: MY_QUESTS_KEY });
  if (results.some((r) => r.points > 0)) {
    void qc.invalidateQueries({ queryKey: MY_POINTS_KEY });
    void qc.invalidateQueries({ queryKey: MY_POINTS_HISTORY_KEY });
  }
};

export const useQuestFlusher = () => {
  const token = useAccessToken();
  const account = tokenAccount(token);
  const qc = useQueryClient();
  useEffect(() => {
    if (!account || !token) return;
    const run = async () => {
      const { results } = await flushMarks(account, token);
      if (results.length === 0) return;
      qc.setQueryData<MyQuests>(MY_QUESTS_KEY, (old) => applyResults(old, results));
      refreshAfterMarks(qc, results);
    };
    void run();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void run();
    }, FLUSH_MS);
    const now = () => void run();
    window.addEventListener(MARK_EVENT, now);
    return () => {
      clearInterval(timer);
      window.removeEventListener(MARK_EVENT, now);
    };
  }, [account, token, qc]);
};
