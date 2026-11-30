"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSession, signIn } from "next-auth/react";
import type { Post } from "@/types/api";
import { useLike } from "@/hooks/use-like";
import { useNow } from "@/hooks/use-now";
import { useSubscriptions, useToggleSubscription } from "@/hooks/use-subscription";
import { postTitleAndExcerpt, relativeTime } from "@/lib/derive";

/** Everything a feed card needs: source, texts, category, like/subscribe handlers. */
export function usePostActions(post: Post) {
  const t = useTranslations("feed");
  const locale = useLocale();
  const now = useNow();
  const { data: session } = useSession();
  const like = useLike(post.id);
  const { data: subscriptions } = useSubscriptions();
  const { subscribe, unsubscribe } = useToggleSubscription();

  const sourceName = post.player
    ? (locale === "ru" && post.player.nameRu) || post.player.nameEn
    : post.mediaSource?.name ?? "PokerLife";
  const sourceAvatar = post.player?.photoUrl ?? post.mediaSource?.avatarUrl ?? null;
  const { title, excerpt } = postTitleAndExcerpt(post.text);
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
    title,
    excerpt,
    preview: post.mediaUrls[0] ?? null,
    category: t(`categories.${post.category}` as "categories.EVENTS"),
    time: now === null ? "" : relativeTime(post.createdAt, now, locale),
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

export const isVideoUrl = (url: string) => /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url);
