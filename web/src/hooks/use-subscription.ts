"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { authApiFetch } from "@/lib/api";
import { addPendingSubscription, bumpFollowers, followersKey, removeSubscription } from "@/lib/engagement";
import type { PostsFilters } from "@/lib/queries";
import type { Subscription } from "@/types/api";

export function useSubscriptions() {
  const { data: session } = useSession();
  const token = (session as { accessToken?: string } | null)?.accessToken;

  return useQuery({
    queryKey: ["subscriptions"],
    queryFn: () => authApiFetch<Subscription[]>("/subscriptions", token!),
    enabled: !!token,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Subscribe / unsubscribe. Optimistic: the button flips (a pending subscription) and a player's followers
 * count moves ±1 at once; a failure rolls both back; afterwards both are re-read from the server.
 */
export function useToggleSubscription() {
  const { data: session } = useSession();
  const token = (session as { accessToken?: string } | null)?.accessToken;
  const queryClient = useQueryClient();

  const settle = (playerId: string | null | undefined) => {
    void queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
    if (playerId) void queryClient.invalidateQueries({ queryKey: followersKey(playerId) });
    // The "following" feed is built from the subscriptions on the server: drop its cached pages, or the tab keeps
    // showing the old list until staleTime runs out.
    void queryClient.invalidateQueries({
      queryKey: ["posts"],
      predicate: (q) => (q.queryKey[1] as PostsFilters | undefined)?.favorites === true,
    });
  };

  const subscribe = useMutation({
    mutationFn: (body: { playerId?: string; mediaSourceId?: string }) => {
      if (!token) throw new Error("Not authenticated");
      return authApiFetch<Subscription>("/subscriptions", token, {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: ["subscriptions"] });
      const previous = queryClient.getQueryData<Subscription[]>(["subscriptions"]);
      addPendingSubscription(queryClient, body);
      if (body.playerId) bumpFollowers(queryClient, body.playerId, 1);
      return { previous };
    },
    onError: (_err, body, context) => {
      queryClient.setQueryData(["subscriptions"], context?.previous);
      if (body.playerId) bumpFollowers(queryClient, body.playerId, -1);
    },
    onSettled: (_data, _err, body) => settle(body.playerId),
  });

  const unsubscribe = useMutation({
    mutationFn: (subId: string) => {
      if (!token) throw new Error("Not authenticated");
      return authApiFetch<{ deleted: boolean }>(`/subscriptions/${subId}`, token, {
        method: "DELETE",
      });
    },
    onMutate: async (subId) => {
      await queryClient.cancelQueries({ queryKey: ["subscriptions"] });
      const previous = queryClient.getQueryData<Subscription[]>(["subscriptions"]);
      const playerId = previous?.find((s) => s.id === subId)?.playerId ?? null;
      removeSubscription(queryClient, subId);
      if (playerId) bumpFollowers(queryClient, playerId, -1);
      return { previous, playerId };
    },
    onError: (_err, _subId, context) => {
      queryClient.setQueryData(["subscriptions"], context?.previous);
      if (context?.playerId) bumpFollowers(queryClient, context.playerId, 1);
    },
    onSettled: (_data, _err, _subId, context) => settle(context?.playerId),
  });

  return { subscribe, unsubscribe };
}
