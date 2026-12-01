"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Post } from "@/types/api";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { sourceHost } from "@/lib/derive";

/** Mentioned players, sources and photo credit under a post body. Renders nothing for plain TG posts. */
export function PostExtras({ post }: { post: Post }) {
  const t = useTranslations("feed");
  const locale = useLocale();
  const players = (post.players ?? []).filter((p) => p.id !== post.player?.id);
  const sources = post.sourceUrls ?? [];
  if (!players.length && !sources.length && !post.imageCredit) return null;

  return (
    <div className="mt-4 flex flex-col gap-3 text-[13px]">
      {players.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow text-muted-foreground">{t("inPost")}</span>
          {players.map((p) => (
            <Link
              key={p.id}
              href={`/players/${p.slug}`}
              className="flex items-center gap-1.5 rounded-full bg-surface-2 py-1 pr-3 pl-1 font-semibold transition-colors hover:text-brand"
            >
              <Avatar src={p.photoUrl} name={p.nameEn} className="size-6" />
              {(locale === "ru" && p.nameRu) || p.nameEn}
            </Link>
          ))}
        </div>
      )}
      {sources.length > 0 && (
        <p className="text-muted-foreground">
          {t("sources")}:{" "}
          {sources.map((url, i) => (
            <span key={url}>
              {i > 0 && ", "}
              <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="underline-offset-2 hover:text-brand hover:underline">
                {sourceHost(url)}
              </a>
            </span>
          ))}
        </p>
      )}
      {post.imageCredit && <p className="text-xs text-muted-foreground">{post.imageCredit}</p>}
    </div>
  );
}
