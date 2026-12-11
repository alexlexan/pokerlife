import type { QueryClient } from "@tanstack/react-query";
import type { Subscription } from "@/types/api";
import { followersKey } from "@/entities/player";

/** Optimistic cache writes of a subscribe / unsubscribe click: the subscriptions list and a player's followers count. */

/** Shift a player's cached followers count (only if it is cached). */
export const bumpFollowers = (qc: QueryClient, playerId: string, delta: number) => {
  qc.setQueryData<{ followersCount: number }>(followersKey(playerId), (old) =>
    old ? { followersCount: Math.max(0, old.followersCount + delta) } : old,
  );
};

const PENDING = "pending:";

/** A subscription shown before the server confirms it (its id is not a real one yet). */
export const addPendingSubscription = (qc: QueryClient, body: { playerId?: string; mediaSourceId?: string }) => {
  const pending: Subscription = {
    id: `${PENDING}${body.playerId ?? body.mediaSourceId}`,
    userId: "",
    playerId: body.playerId ?? null,
    mediaSourceId: body.mediaSourceId ?? null,
    player: null,
    mediaSource: null,
  };
  qc.setQueryData<Subscription[]>(["subscriptions"], (old) => (old ? [...old, pending] : old));
};

export const isPendingSubscription = (sub: Subscription) => sub.id.startsWith(PENDING);

export const removeSubscription = (qc: QueryClient, subId: string) => {
  qc.setQueryData<Subscription[]>(["subscriptions"], (old) => old?.filter((s) => s.id !== subId));
};
