"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useSession, signIn } from "next-auth/react";
import { Heart, BellPlus, BellOff, MessageCircle } from "lucide-react";
import type { Post } from "@/types/api";
import { useLike } from "@/hooks/use-like";
import { useSubscriptions, useToggleSubscription } from "@/hooks/use-subscription";
import { useNow } from "@/hooks/use-now";
import { Avatar } from "@/components/ui/avatar";
import { postTitleAndExcerpt, relativeTime } from "@/lib/derive";
import { cn } from "@/lib/utils";

const isVideoUrl = (url: string) => /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url);

export function PostCard({ post, onExpand }: { post: Post; onExpand: () => void }) {
  const t = useTranslations("feed");
  const locale = useLocale();
  const { data: session } = useSession();
  const like = useLike(post.id);
  const now = useNow();
  const { data: subscriptions } = useSubscriptions();
  const { subscribe, unsubscribe } = useToggleSubscription();

  const sourceName = post.player
    ? (locale === "ru" && post.player.nameRu) || post.player.nameEn
    : post.mediaSource?.name ?? "PokerLife";
  const sourceAvatar = post.player?.photoUrl ?? post.mediaSource?.avatarUrl ?? null;
  const { title, excerpt } = postTitleAndExcerpt(post.text);
  const preview = post.mediaUrls[0] ?? null;
  const category = t(`categories.${post.category}` as "categories.EVENTS");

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
  const toggleSub = withAuth(() => {
    if (sub) unsubscribe.mutate(sub.id);
    else if (playerId) subscribe.mutate({ playerId });
    else if (mediaId) subscribe.mutate({ mediaSourceId: mediaId });
  });
  const toggleLike = withAuth(() => like.mutate());

  return (
    <article
      onClick={onExpand}
      className="group cursor-pointer overflow-hidden rounded-[22px] border border-ink/9 bg-surface shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_20px_40px_-24px_rgb(0_0_0/0.35)] transition-transform motion-safe:hover:-translate-y-[3px]"
    >
      {preview && (
        <div className="relative aspect-[16/10] overflow-hidden bg-surface-2">
          {isVideoUrl(preview) ? (
            <video src={preview} muted playsInline preload="metadata" className="size-full object-cover" />
          ) : (
            <Image
              src={preview}
              alt={title || sourceName}
              fill
              sizes="(min-width: 1024px) 400px, 100vw"
              unoptimized
              className="object-cover"
            />
          )}
          <span className="glass absolute left-3.5 top-3.5 rounded-full px-2.5 py-1 text-[11px] font-semibold">
            {category}
          </span>
        </div>
      )}

      <div className="p-5">
        <header className="flex items-center gap-2.5 text-[13px]">
          <Avatar src={sourceAvatar} name={sourceName} className="size-[30px]" />
          <b className="truncate font-semibold">{sourceName}</b>
          {now !== null && (
            <span className="shrink-0 text-xs text-muted-foreground">{relativeTime(post.createdAt, now, locale)}</span>
          )}
          {(playerId || mediaId) && (
            <button
              type="button"
              onClick={toggleSub}
              title={sub ? t("unsubscribe") : t("subscribe")}
              className="cursor-pointer text-muted-foreground transition-colors hover:text-brand"
            >
              {sub ? <BellOff className="size-3.5 text-brand" /> : <BellPlus className="size-3.5" />}
            </button>
          )}
          {!preview && (
            <span className="ml-auto shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
              {category}
            </span>
          )}
        </header>

        {title && <h3 className="mt-3 line-clamp-2 text-[19px] leading-tight">{title}</h3>}
        {excerpt && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{excerpt}</p>}

        <footer className="mt-4 flex items-center gap-4 border-t border-ink/8 pt-3.5 text-[13px] text-muted-foreground">
          <button
            type="button"
            onClick={toggleLike}
            aria-label={t("like")}
            className="flex cursor-pointer items-center gap-1.5 transition-colors hover:text-brand"
          >
            <Heart className={cn("size-4", post.likedByMe && "fill-brand text-brand")} />
            {post.likeCount > 0 && post.likeCount}
          </button>
          {post.commentsCount != null && (
            <span className="flex items-center gap-1.5">
              <MessageCircle className="size-4" />
              {post.commentsCount}
            </span>
          )}
          <span className="ml-auto font-semibold text-brand">{t("read")}</span>
        </footer>
      </div>
    </article>
  );
}
