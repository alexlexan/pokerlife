"use client";
// «Взять» / «Отказаться»: POST /me/quests/:key/take | drop. My achievements get the returned row at once; my quests (what
// the page trackers mark) are refetched. A refusal (409 finished, 403, 429) refetches both, so the card shows the truth.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MY_ACHIEVEMENTS_KEY, MY_QUESTS_KEY } from "@/entities/achievement";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { track } from "@/shared/lib/analytics";
import type { MyAchievements, QuestToggle } from "@/types/api";

type ToggleQuestArgs = { key: string; take: boolean };

export const useToggleQuest = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, take }: ToggleQuestArgs) =>
      apiFetchWithError<QuestToggle>(`/me/quests/${encodeURIComponent(key)}/${take ? "take" : "drop"}`, token, { method: "POST" }),
    onSuccess: ({ item }, { key, take }) => {
      if (take) track("take_quest", { quest_id: key });
      qc.setQueryData<MyAchievements>(MY_ACHIEVEMENTS_KEY, (old) =>
        old ? { ...old, items: [...old.items.filter((i) => i.key !== item.key), item] } : old,
      );
      void qc.invalidateQueries({ queryKey: MY_QUESTS_KEY });
    },
    onError: () => {
      void qc.invalidateQueries({ queryKey: MY_ACHIEVEMENTS_KEY });
      void qc.invalidateQueries({ queryKey: MY_QUESTS_KEY });
    },
  });
};
