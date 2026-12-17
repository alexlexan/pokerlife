"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { track } from "@/shared/lib/analytics";
import type { MyFollows, SubscriptionNotify } from "@/types/api";
import { MY_FOLLOWS_KEY, setFollowNotify } from "./cache";

type NotifyVars = { id: string; notify: boolean };

/** The bell of one subscription (PATCH /subscriptions/:id). Optimistic in the tab list; a failure rolls it back. */
export const useToggleNotify = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notify }: NotifyVars) =>
      apiFetchWithError<SubscriptionNotify>(`/subscriptions/${id}`, token, { method: "PATCH", body: JSON.stringify({ notify }) }),
    onMutate: async ({ id, notify }) => {
      await qc.cancelQueries({ queryKey: MY_FOLLOWS_KEY });
      const previous = qc.getQueryData<MyFollows>(MY_FOLLOWS_KEY);
      setFollowNotify(qc, id, notify);
      return { previous };
    },
    onError: (_err, _vars, context) => qc.setQueryData(MY_FOLLOWS_KEY, context?.previous),
    onSuccess: (_r, { notify }) => track("toggle_notify", { on: notify }),
    onSettled: () => qc.invalidateQueries({ queryKey: MY_FOLLOWS_KEY }),
  });
};
