"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useSession, signIn } from "next-auth/react";
import type { AnyPost } from "@/types/api";
import { useLike } from "@/hooks/use-like";
import { useNow } from "@/hooks/use-now";
import { useSubscriptions, useToggleSubscription } from "@/hooks/use-subscription";
import { isVideoUrl, postSourceName, postHeadline, postText } from "@/lib/derive";
import { formatRelative } from "@/lib/format";

/** Everything a feed card needs: source, texts, category, like/subscribe handlers. */
export function usePostActions(post: AnyPost) {
  const t = useTranslations("feed");
  const locale = useLocale();
  const format = useFormatter();
  const now = useNow();
  const { data: session } = useSession();
  const like = useLike(post.id);
  const { data: subscriptions } = useSubscriptions();
  const { subscribe, unsubscribe } = useToggleSubscription();

  const sourceName = postSourceName(post, locale);
  const sourceAvatar = post.player?.photoUrl ?? post.mediaSource?.avatarUrl ?? null;
  const text = postText(post, locale);
  const { title, excerpt, body } = postHeadline(post, locale);
  const playerId = post.player?.id;
  const mediaId = post.mediaSource?.id;
  const sub = subscriptions?.find(
    (s) => (playerId && s.playerId === playerId) || (mediaId && s.mediaSourceId === mediaId),
  );

  const withAuth = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!session) {
      signIn("google");
      return;
    }
    fn();
  };

  return {
    t,
    sourceName,
    sourceAvatar,
    text,
    title,
    excerpt,
    body,
    preview: post.mediaUrls[0] ?? null,
    /** First still image of the post: the poster of a video preview, so the video itself loads only on play. */
    poster: post.mediaUrls.find((u) => !isVideoUrl(u)),
    category: t(`categories.${post.category}` as "categories.EVENTS"),
    time: now === null ? "" : formatRelative(format, post.createdAt, now),
    canSubscribe: Boolean(playerId || mediaId),
    subscribed: Boolean(sub),
    toggleSub: withAuth(() => {
      if (sub) unsubscribe.mutate(sub.id);
      else if (playerId) subscribe.mutate({ playerId });
      else if (mediaId) subscribe.mutate({ mediaSourceId: mediaId });
    }),
    toggleLike: withAuth(() => like.mutate()),
  };
}

export { isVideoUrl } from "@/lib/derive";
