"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Post } from "@/types/api";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { localName } from "@/lib/derive";
import { parseCredit } from "../lib/post-text";

type PostExtrasProps = {
  post: Post;
};

/**
 * Mentioned players, photo credit and, for posts taken from X, the link to the original under a post body (other source
 * links stay in the DB, not shown). Renders nothing for plain TG posts.
 */
export const PostExtras = ({ post }: PostExtrasProps) => {
  const t = useTranslations("feed");
  const locale = useLocale();
  const players = (post.players ?? []).filter((p) => p.id !== post.player?.id);
  const credit = parseCredit(post.imageCredit);
  const xUrl = post.xUrl ?? null;
  if (!players.length && !credit && !xUrl) return null;

  return (
    <div className="mt-4 flex flex-col gap-3 text-13">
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
              {localName(p, locale)}
            </Link>
          ))}
        </div>
      )}
      {xUrl && (
        <a
          href={xUrl}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="w-fit text-xs font-semibold text-muted-foreground transition-colors hover:text-brand"
        >
          {t("openOnX")} ↗
        </a>
      )}
      {credit && (
        <p className="text-xs text-muted-foreground">
          {t(credit.kind === "photo" ? "photoCredit" : "illustrationCredit", { source: credit.source })}
        </p>
      )}
    </div>
  );
};
