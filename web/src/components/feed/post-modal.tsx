"use client";

import { useEffect } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import type { Post } from "@/types/api";
import { CATEGORY_COLORS } from "./category-colors";

function getInitials(name: string): string {
  return name.split(" ").slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase();
}

interface Props {
  post: Post;
  onClose: () => void;
}

export function PostModal({ post, onClose }: Props) {
  const locale = useLocale();
  const t = useTranslations("feed");

  const playerName = post.player?.nameRu ?? post.player?.nameEn ?? "PokerLife";
  const title = locale === "ru" ? post.titleRu : post.titleEn;
  const body = locale === "ru" ? post.bodyRu : post.bodyEn;
  const badge = CATEGORY_COLORS[post.category] ?? { bg: "#161a1f", color: "#94a3b8" };

  const reactionCounts = post.reactions.reduce<Record<string, number>>((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] ?? 0) + 1;
    return acc;
  }, {});

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 px-4 py-8"
      onClick={onClose}
    >
      <article
        className="w-full max-w-[640px] overflow-hidden rounded-[16px] border border-border bg-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-2.5 px-5 pt-5 pb-0">
          {post.player?.photoUrl ? (
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full">
              <Image
                src={post.player.photoUrl}
                alt={playerName}
                fill
                className="object-cover"
                unoptimized
              />
            </div>
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[12px] font-semibold text-primary">
              {getInitials(playerName)}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="text-[14px] font-semibold text-foreground">{playerName}</div>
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
        <div className="px-5 py-4">
          {title && (
            <h2 className="mb-3 text-[17px] font-bold leading-snug text-foreground">{title}</h2>
          )}
          {body && (
            <p className="text-[14px] leading-relaxed text-muted-foreground whitespace-pre-wrap">{body}</p>
          )}
        </div>

        {/* Images */}
        {post.mediaUrls.length > 0 && (
          <div className="flex flex-col gap-2 px-5 pb-4">
            {post.mediaUrls.map((url, i) => (
              <div
                key={i}
                className="relative w-full overflow-hidden rounded-[10px] border border-border"
                style={{ paddingBottom: "56.25%" }}
              >
                <Image
                  src={url}
                  alt={`Media ${i + 1}`}
                  fill
                  className="object-cover"
                  unoptimized
                />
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
