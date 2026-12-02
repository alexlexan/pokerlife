"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useSession, signIn } from "next-auth/react";
import type { AnyPost } from "@/types/api";
import { useLike } from "@/hooks/use-like";
import { usePostStats } from "@/hooks/use-post-stats";
import { isPendingSubscription } from "@/lib/engagement";
import { useNow } from "@/hooks/use-now";
import { useSubscriptions, useToggleSubscription } from "@/hooks/use-subscription";
import { isVideoUrl, postSourceName, postHeadline, postSeoTitle, postText } from "@/lib/derive";
import { formatRelative } from "@/lib/format";

/** Everything a feed card needs: source, texts, category, live counters, like/subscribe handlers. */
export function usePostActions(post: AnyPost) {
  const t = useTranslations("feed");
  const locale = useLocale();
  const format = useFormatter();
  const now = useNow();
  const { data: session } = useSession();
  const like = useLike(post.id);
  const stats = usePostStats(post);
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
    /** "" = no headline (a TG post whose text is a caption): render the text in body type, never as a heading. */
    title,
    excerpt,
    body,
    /** Document title text: the headline, or «<author>: <start of the text>» for a post without one. */
    seoTitle: postSeoTitle(post, sourceName, locale),
    preview: post.mediaUrls[0] ?? null,
    /** First still image of the post: the poster of a video preview, so the video itself loads only on play. */
    poster: post.mediaUrls.find((u) => !isVideoUrl(u)),
    category: t(`categories.${post.category}` as "categories.EVENTS"),
    time: now === null ? "" : formatRelative(format, post.createdAt, now, t("justNow")),
    canSubscribe: Boolean(playerId || mediaId),
    subscribed: Boolean(sub),
    toggleSub: withAuth(() => {
      if (sub && isPendingSubscription(sub)) return;
      if (sub) unsubscribe.mutate(sub.id);
      else if (playerId) subscribe.mutate({ playerId });
      else if (mediaId) subscribe.mutate({ mediaSourceId: mediaId });
    }),
    /** Live (GET /posts/stats) once loaded, else the post's own numbers; mutations patch them everywhere. */
    likeCount: stats.likeCount,
    commentsCount: stats.commentsCount,
    liked: stats.likedByMe,
    toggleLike: withAuth(() => like.mutate(stats)),
  };
}

export { isVideoUrl } from "@/lib/derive";
