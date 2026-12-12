import type { QueryClient } from "@tanstack/react-query";
import type { MyFollows, Subscription } from "@/types/api";
import { MY_FOLLOWS_KEY } from "@/entities/follow";
import { followersKey } from "@/entities/player";

/** Optimistic cache writes of a subscribe / unsubscribe / bell click: the subscriptions list, a player's followers count, the tab list. */

/** GET /me/subscriptions — the «Подписки» tab (the key lives in entities/follow). */
export { MY_FOLLOWS_KEY };

/** Shift a player's cached followers count (only if it is cached). */
export const bumpFollowers = (qc: QueryClient, playerId: string, delta: number) => {
  qc.setQueryData<{ followersCount: number }>(followersKey(playerId), (old) =>
    old ? { followersCount: Math.max(0, old.followersCount + delta) } : old,
  );
};

const PENDING = "pending:";

type PendingBody = { playerId?: string; mediaSourceId?: string; streamId?: string };

/** A subscription shown before the server confirms it (its id is not a real one yet). */
export const addPendingSubscription = (qc: QueryClient, body: PendingBody) => {
  const pending: Subscription = {
    id: `${PENDING}${body.playerId ?? body.mediaSourceId ?? body.streamId}`,
    userId: "",
    playerId: body.playerId ?? null,
    mediaSourceId: body.mediaSourceId ?? null,
    streamId: body.streamId ?? null,
    notify: true,
    createdAt: new Date().toISOString(),
    player: null,
    mediaSource: null,
  };
  qc.setQueryData<Subscription[]>(["subscriptions"], (old) => (old ? [...old, pending] : old));
};

export const isPendingSubscription = (sub: Subscription) => sub.id.startsWith(PENDING);

export const removeSubscription = (qc: QueryClient, subId: string) => {
  qc.setQueryData<Subscription[]>(["subscriptions"], (old) => old?.filter((s) => s.id !== subId));
};

/** Flip one bell in the cached tab list (the caller rolls back on failure). */
export const setFollowNotify = (qc: QueryClient, subId: string, notify: boolean) => {
  qc.setQueryData<MyFollows>(MY_FOLLOWS_KEY, (old) =>
    old ? { ...old, items: old.items.map((i) => (i.id === subId ? { ...i, notify } : i)) } : old,
  );
};
