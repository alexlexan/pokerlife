"use client";

import Image from "next/image";
import { useTranslations, useLocale } from "next-intl";
import type { Post } from "@/types/api";
import { CATEGORY_COLORS } from "./category-colors";

const TRUNCATE_AT = 500;

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}м`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}ч`;
  return `${Math.floor(h / 24)}д`;
}

function getInitials(name: string): string {
  return name.split(" ").slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase();
}

interface Props {
  post: Post;
  onExpand: () => void;
}

export function PostCard({ post, onExpand }: Props) {
  const t = useTranslations("feed");
  const locale = useLocale();

  const playerName = post.player?.nameRu ?? post.player?.nameEn ?? "PokerLife";
  const title = locale === "ru" ? post.titleRu : post.titleEn;
  const body = locale === "ru" ? post.bodyRu : post.bodyEn;
  const bodyText = body ?? "";
  const isTruncated = bodyText.length > TRUNCATE_AT;
  const displayText = isTruncated ? bodyText.slice(0, TRUNCATE_AT) + "…" : bodyText;

  const badge = CATEGORY_COLORS[post.category] ?? { bg: "#161a1f", color: "#94a3b8" };

  const reactionCounts = post.reactions.reduce<Record<string, number>>((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <article
      className="overflow-hidden rounded-[14px] border border-border bg-card cursor-pointer transition-colors hover:border-border/80"
      onClick={onExpand}
    >
      {/* Header */}
      <div className="px-[18px] pt-4 pb-0">
        <div className="flex items-center gap-2.5 mb-3">
          {/* Avatar */}
          {post.player?.photoUrl ? (
            <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full">
              <Image
                src={post.player.photoUrl}
                alt={playerName}
                fill
                className="object-cover"
                unoptimized
              />
            </div>
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[11px] font-semibold text-primary">
              {getInitials(playerName)}
            </div>
          )}

          {/* Name + time */}
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold text-foreground">{playerName}</div>
            <div className="text-[11px] text-muted-foreground">{relativeTime(post.createdAt)}</div>
          </div>

          {/* Category badge */}
          <span
            className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold"
            style={{ background: badge.bg, color: badge.color }}
          >
            {t(`categories.${post.category}` as any)}
          </span>
        </div>

        {/* Title */}
        {title && (
          <h3 className="mb-2 text-[15px] font-semibold leading-snug text-foreground">{title}</h3>
        )}

        {/* Body */}
        {displayText && (
          <div className="mb-2">
            <p className="text-[13px] leading-relaxed text-muted-foreground">{displayText}</p>
            {isTruncated && (
              <span className="text-[12px] font-medium text-primary">{t("readMore")}</span>
            )}
          </div>
        )}
      </div>

      {/* Image preview */}
      {post.mediaUrls[0] && (
        <div className="mx-[18px] mb-3 mt-2 overflow-hidden rounded-[10px] border border-border">
          <div className="relative h-[180px] w-full">
            <Image
              src={post.mediaUrls[0]}
              alt={title ?? playerName}
              fill
              className="object-cover"
              unoptimized
            />
          </div>
        </div>
      )}

      {/* Reactions */}
      {Object.keys(reactionCounts).length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-[18px] pb-4 pt-1">
          {Object.entries(reactionCounts).map(([emoji, count]) => (
            <span
              key={emoji}
              className="rounded-full border border-border bg-background px-3 py-1 text-[12px] text-foreground"
            >
              {emoji} {count}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
