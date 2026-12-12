"use client";

import type { MouseEvent } from "react";
import { useAuthGuard } from "@/shared/api";
import { isPendingSubscription } from "./cache";
import { useSubscriptions, useToggleSubscription, type SubscriptionTarget } from "./use-subscriptions";

type SubscriptionState = {
  /** There is something to subscribe to (a player, a media source or a stream channel). */
  canSubscribe: boolean;
  subscribed: boolean;
  /** Click handler: a guest goes to sign-in; a pending subscription ignores clicks until confirmed. */
  toggle: (e: MouseEvent) => void;
};

/** Subscription to one player, media source or stream channel: whether the viewer has it, and a click handler that flips it. */
export const useSubscription = ({ playerId, mediaSourceId, streamId }: SubscriptionTarget): SubscriptionState => {
  const guard = useAuthGuard();
  const { data: subscriptions } = useSubscriptions();
  const { subscribe, unsubscribe } = useToggleSubscription();
  const sub = subscriptions?.find(
    (s) =>
      (playerId && s.playerId === playerId) ||
      (mediaSourceId && s.mediaSourceId === mediaSourceId) ||
      (streamId && s.streamId === streamId),
  );

  return {
    canSubscribe: Boolean(playerId || mediaSourceId || streamId),
    subscribed: Boolean(sub),
    toggle: guard(() => {
      if (sub && isPendingSubscription(sub)) return;
      if (sub) unsubscribe.mutate(sub.id);
      else if (playerId) subscribe.mutate({ playerId });
      else if (mediaSourceId) subscribe.mutate({ mediaSourceId });
      else if (streamId) subscribe.mutate({ streamId });
    }),
  };
};

type PostSource = { player?: { id: string } | null; mediaSource?: { id: string } | null };

/** Subscription to whoever a post is from: its player, else its media source (our own posts have neither). */
export const usePostSourceSubscription = (post: PostSource): SubscriptionState =>
  useSubscription({ playerId: post.player?.id, mediaSourceId: post.mediaSource?.id });
