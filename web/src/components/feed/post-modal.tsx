"use client";

import { useEffect, useCallback } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Post } from "@/types/api";
import { CATEGORY_COLORS } from "./category-colors";
import { MarkdownText } from "./markdown-text";

function getInitials(name: string): string {
  return name.split(" ").slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase();
}

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url);
}

interface Props {
  post: Post;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
}

export function PostModal({ post, onClose, onPrev, onNext }: Props) {
  const t = useTranslations("feed");

  const sourceName = post.player
    ? (post.player.nameRu ?? post.player.nameEn)
    : post.mediaSource?.name ?? "PokerLife";
  const sourceAvatar = post.player?.photoUrl ?? post.mediaSource?.avatarUrl ?? null;
  const badge = CATEGORY_COLORS[post.category] ?? { bg: "#161a1f", color: "#94a3b8" };

  const reactionCounts = post.reactions.reduce<Record<string, number>>((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] ?? 0) + 1;
    return acc;
  }, {});

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && onPrev) onPrev();
      if (e.key === "ArrowRight" && onNext) onNext();
    },
    [onClose, onPrev, onNext],
  );

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [handleKeyDown]);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-black/70 px-4 py-8"
      onClick={onClose}
    >
      {/* Prev arrow */}
      {onPrev && (
        <button
          onClick={(e) => { e.stopPropagation(); onPrev(); }}
          className="hidden md:flex fixed left-4 top-1/2 -translate-y-1/2 z-50 h-10 w-10 items-center justify-center rounded-full bg-background/80 border border-border text-foreground backdrop-blur-sm transition-colors hover:bg-background"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}

      {/* Next arrow */}
      {onNext && (
        <button
          onClick={(e) => { e.stopPropagation(); onNext(); }}
          className="hidden md:flex fixed right-4 top-1/2 -translate-y-1/2 z-50 h-10 w-10 items-center justify-center rounded-full bg-background/80 border border-border text-foreground backdrop-blur-sm transition-colors hover:bg-background"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}

      <article
        className="my-auto w-full max-w-[640px] overflow-hidden rounded-[16px] border border-border bg-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-2.5 px-5 pt-5 pb-0">
          {sourceAvatar ? (
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full">
              <Image
                src={sourceAvatar}
                alt={sourceName}
                fill
                className="object-cover"
                unoptimized
              />
            </div>
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[12px] font-semibold text-primary">
              {getInitials(sourceName)}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="text-[14px] font-semibold text-foreground">{sourceName}</div>
          </div>
          <span
            className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold"
            style={{ background: badge.bg, color: badge.color }}
          >
            {t(`categories.${post.category}` as any)}
          </span>
          <button
            onClick={onClose}
            className="ml-2 flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            aria-label={t("close")}
          >
            ✕
          </button>
        </div>

        {/* Content */}
        {post.text && (
          <div className="px-5 py-4">
            <MarkdownText className="text-[14px] leading-relaxed text-muted-foreground">
              {post.text}
            </MarkdownText>
          </div>
        )}

        {/* Media */}
        {post.mediaUrls.length > 0 && (
          <div className="flex flex-col gap-2 px-5 pb-4">
            {post.mediaUrls.map((url, i) => (
              <div key={i} className="relative overflow-hidden rounded-[10px]">
                {/* Blurred background — same image stretched & blurred */}
                {!isVideoUrl(url) && (
                  <div
                    className="absolute inset-0 scale-110"
                    style={{
                      backgroundImage: `url(${url})`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                      filter: "blur(20px) brightness(0.4)",
                    }}
                  />
                )}
                {isVideoUrl(url) ? (
                  <video
                    src={url}
                    controls
                    playsInline
                    preload="metadata"
                    className="relative w-full max-h-[70vh]"
                  />
                ) : (
                  <Image
                    src={url}
                    alt={`Media ${i + 1}`}
                    width={0}
                    height={0}
                    sizes="100vw"
                    style={{ maxHeight: "70vh", width: "auto", height: "auto", margin: "0 auto" }}
                    className="relative object-contain"
                    unoptimized
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Reactions */}
        {Object.keys(reactionCounts).length > 0 && (
          <div className="flex flex-wrap gap-1.5 border-t border-border px-5 py-4">
            {Object.entries(reactionCounts).map(([emoji, count]) => (
              <span
                key={emoji}
                className="rounded-full border border-border bg-background px-3 py-1.5 text-[13px] text-foreground"
              >
                {emoji} {count}
              </span>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
