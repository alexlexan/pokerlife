"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authApiFetch } from "@/lib/api";
import { MY_ACHIEVEMENTS_KEY } from "@/entities/achievement";
import { followersKey } from "@/entities/player";
import type { PostsFilters } from "@/entities/post";
import type { Subscription } from "@/types/api";
import { useAccessToken } from "@/shared/api";
import { track } from "@/shared/lib/analytics";
import { MY_FOLLOWS_KEY, addPendingSubscription, bumpFollowers, removeSubscription } from "./cache";

export type SubscriptionTarget = { playerId?: string; mediaSourceId?: string; streamId?: string };

const SUBSCRIPTIONS = ["subscriptions"] as const;

/** The viewer's subscriptions (players and media sources); empty for a guest. */
export const useSubscriptions = () => {
  const token = useAccessToken();
  return useQuery({
    queryKey: SUBSCRIPTIONS,
    queryFn: () => authApiFetch<Subscription[]>("/subscriptions", token!),
    enabled: !!token,
    staleTime: 5 * 60 * 1000,
  });
};

const requireToken = (token: string | undefined): string => {
  if (!token) throw new Error("Not authenticated");
  return token;
};

/** The GA4 target of a subscription body (exactly one id is set). */
const subscribeTarget = (b: SubscriptionTarget) =>
  b.playerId
    ? ({ target_type: "player", target_id: b.playerId } as const)
    : b.mediaSourceId
      ? ({ target_type: "media", target_id: b.mediaSourceId } as const)
      : b.streamId
        ? ({ target_type: "stream", target_id: b.streamId } as const)
        : null;

/**
 * Subscribe / unsubscribe. Optimistic: the button flips (a pending subscription) and a player's followers
 * count moves ±1 at once; a failure rolls both back; afterwards both are re-read from the server.
 */
export const useToggleSubscription = () => {
  const token = useAccessToken();
  const queryClient = useQueryClient();

  const settle = (playerId: string | null | undefined) => {
    void queryClient.invalidateQueries({ queryKey: SUBSCRIPTIONS });
    if (playerId) {
      void queryClient.invalidateQueries({ queryKey: followersKey(playerId) });
      // player follows count toward an achievement
      void queryClient.invalidateQueries({ queryKey: MY_ACHIEVEMENTS_KEY });
    }
    // the «Подписки» tab and its badge
    void queryClient.invalidateQueries({ queryKey: MY_FOLLOWS_KEY });
    void queryClient.invalidateQueries({ queryKey: ["me", "counts"] });
    // The "following" feed is built from the subscriptions on the server: drop its cached pages, or the tab keeps
    // showing the old list until staleTime runs out.
    void queryClient.invalidateQueries({
      queryKey: ["posts"],
      predicate: (q) => (q.queryKey[1] as PostsFilters | undefined)?.favorites === true,
    });
  };

  const subscribe = useMutation({
    mutationFn: (body: SubscriptionTarget) =>
      authApiFetch<Subscription>("/subscriptions", requireToken(token), {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: SUBSCRIPTIONS });
      const previous = queryClient.getQueryData<Subscription[]>(SUBSCRIPTIONS);
      addPendingSubscription(queryClient, body);
      if (body.playerId) bumpFollowers(queryClient, body.playerId, 1);
      return { previous };
    },
    onError: (_err, body, context) => {
      queryClient.setQueryData(SUBSCRIPTIONS, context?.previous);
      if (body.playerId) bumpFollowers(queryClient, body.playerId, -1);
    },
    onSuccess: (_sub, body) => {
      const target = subscribeTarget(body);
      if (target) track("subscribe", target);
    },
    onSettled: (_data, _err, body) => settle(body.playerId),
  });

  const unsubscribe = useMutation({
    mutationFn: (subId: string) =>
      authApiFetch<{ deleted: boolean }>(`/subscriptions/${subId}`, requireToken(token), { method: "DELETE" }),
    onMutate: async (subId) => {
      await queryClient.cancelQueries({ queryKey: SUBSCRIPTIONS });
      const previous = queryClient.getQueryData<Subscription[]>(SUBSCRIPTIONS);
      const playerId = previous?.find((s) => s.id === subId)?.playerId ?? null;
      removeSubscription(queryClient, subId);
      if (playerId) bumpFollowers(queryClient, playerId, -1);
      return { previous, playerId };
    },
    onError: (_err, _subId, context) => {
      queryClient.setQueryData(SUBSCRIPTIONS, context?.previous);
      if (context?.playerId) bumpFollowers(queryClient, context.playerId, 1);
    },
    onSettled: (_data, _err, _subId, context) => settle(context?.playerId),
  });

  return { subscribe, unsubscribe };
};
