"use client";

import { useRef, useState, useEffect } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useSession, signIn } from "next-auth/react";
import { Heart, UserPlus, UserCheck } from "lucide-react";
import type { Post } from "@/types/api";
import { useLike } from "@/hooks/use-like";
import { useSubscriptions, useToggleSubscription } from "@/hooks/use-subscription";
import { CATEGORY_COLORS } from "./category-colors";
import { MarkdownText } from "./markdown-text";

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url);
}

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}м`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}ч`;
  return `${Math.floor(h / 24)}д`;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
}

interface Props {
  post: Post;
  onExpand: () => void;
  compact?: boolean;
}

export function PostCard({ post, onExpand, compact }: Props) {
  const t = useTranslations("feed");
  const { data: session } = useSession();
  const outerRef = useRef<HTMLDivElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const likeMutation = useLike(post.id);
  const { data: subscriptions } = useSubscriptions();
  const { subscribe, unsubscribe } = useToggleSubscription();

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const check = () => setIsOverflowing(el.scrollHeight > el.clientHeight);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [post]);

  const sourceName = post.player
    ? (post.player.nameRu ?? post.player.nameEn)
    : post.mediaSource?.name ?? "PokerLife";
  const sourceAvatar = post.player?.photoUrl ?? post.mediaSource?.avatarUrl ?? null;
  const bodyText = post.text ?? "";
  const hasRealMedia = post.mediaUrls.length > 0;
  const previewUrl = hasRealMedia ? post.mediaUrls[0] : null;

  const badge = CATEGORY_COLORS[post.category] ?? {
    bg: "#161a1f",
    color: "#94a3b8",
  };

  // Subscription state
  const sourcePlayerId = post.player?.id;
  const sourceMediaId = post.mediaSource?.id;
  const existingSub = subscriptions?.find(
    (s) =>
      (sourcePlayerId && s.playerId === sourcePlayerId) ||
      (sourceMediaId && s.mediaSourceId === sourceMediaId),
  );
  const isSubscribed = !!existingSub;

  const handleLike = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!session) { signIn("google"); return; }
    likeMutation.mutate();
  };

  const handleSubscribe = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!session) { signIn("google"); return; }
    if (isSubscribed && existingSub) {
      unsubscribe.mutate(existingSub.id);
    } else if (sourcePlayerId) {
      subscribe.mutate({ playerId: sourcePlayerId });
    } else if (sourceMediaId) {
      subscribe.mutate({ mediaSourceId: sourceMediaId });
    }
  };

  return (
    <article
      className={`w-full overflow-hidden rounded-[14px] border border-border bg-card cursor-pointer transition-colors hover:border-border/80${compact ? " flex flex-col max-h-full" : ""}`}
      onClick={onExpand}
    >
      {/* Header — fixed at top */}
      <div className="shrink-0 px-[18px] pt-4 pb-0">
        <div className="flex items-center gap-2.5 mb-3">
          {sourceAvatar ? (
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full">
              <Image
                src={sourceAvatar}
                alt={sourceName}
                fill
                className="object-cover"
                unoptimized
              />
            </div>
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[11px] font-semibold text-primary">
              {getInitials(sourceName)}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[13px] font-semibold text-foreground">
                {sourceName}
              </span>
              {(sourcePlayerId || sourceMediaId) && (
                <button
                  onClick={handleSubscribe}
                  className="shrink-0 text-muted-foreground hover:text-primary transition-colors"
                  title={isSubscribed ? t("unsubscribe") : t("subscribe")}
                >
                  {isSubscribed ? (
                    <UserCheck className="h-3.5 w-3.5 text-primary" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {relativeTime(post.createdAt)}
            </div>
          </div>

          <span
            className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold"
            style={{ background: badge.bg, color: badge.color }}
          >
            {t(`categories.${post.category}` as any)}
          </span>
        </div>
      </div>

      {/* Body text — fills remaining space, overflow hidden */}
      {bodyText && (
        <div ref={outerRef} className={`relative px-[18px] ${compact ? "flex-1 min-h-0 overflow-hidden" : "mb-2"}`}>
          <div>
            <MarkdownText
              className="text-[13px] leading-relaxed text-muted-foreground"
            >
              {bodyText}
            </MarkdownText>
          </div>
          {/* Fade + read more */}
          {compact && isOverflowing && (
            <div className="absolute inset-x-0 bottom-0 px-[18px] pt-8 pb-1 bg-linear-to-t from-card via-card/90 to-transparent">
              <span className="text-[12px] font-medium text-primary">
                {t("readMore")}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Media preview — fixed at bottom, capped height in compact mode */}
      {previewUrl && (
        <div className={`shrink-0 mx-[18px] mb-3 mt-2 overflow-hidden rounded-[10px] border border-border${compact ? " max-h-[280px]" : ""}`}>
          {isVideoUrl(previewUrl) ? (
            <video
              src={previewUrl}
              controls
              playsInline
              preload="metadata"
              className="w-full"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <Image
              src={previewUrl}
              alt={sourceName}
              width={0}
              height={0}
              sizes="100vw"
              className={`w-full ${compact ? "object-cover h-full" : ""}`}
              style={compact ? undefined : { height: "auto" }}
              unoptimized
            />
          )}
        </div>
      )}

      {/* Like button */}
      <div className="shrink-0 flex items-center gap-1.5 px-[18px] pb-4 pt-1">
        <button
          onClick={handleLike}
          className="flex items-center gap-1 text-muted-foreground hover:text-red-500 transition-colors"
        >
          <Heart
            className={`h-4 w-4 ${post.likedByMe ? "fill-red-500 text-red-500" : ""}`}
          />
          {post.likeCount > 0 && (
            <span className="text-[12px]">{post.likeCount}</span>
          )}
        </button>
      </div>
    </article>
  );
}
