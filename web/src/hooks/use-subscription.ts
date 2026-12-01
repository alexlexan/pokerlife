"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { authApiFetch } from "@/lib/api";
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

export function useToggleSubscription() {
  const { data: session } = useSession();
  const token = (session as { accessToken?: string } | null)?.accessToken;
  const queryClient = useQueryClient();

  const subscribe = useMutation({
    mutationFn: (body: { playerId?: string; mediaSourceId?: string }) => {
      if (!token) throw new Error("Not authenticated");
      return authApiFetch<Subscription>("/subscriptions", token, {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
    },
  });

  const unsubscribe = useMutation({
    mutationFn: (subId: string) => {
      if (!token) throw new Error("Not authenticated");
      return authApiFetch<{ deleted: boolean }>(`/subscriptions/${subId}`, token, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
    },
  });

  return { subscribe, unsubscribe };
}
