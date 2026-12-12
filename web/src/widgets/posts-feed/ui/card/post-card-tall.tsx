"use client";

import { useTranslations } from "next-intl";
import type { PostSummary } from "@/types/api";
import { Avatar } from "@/components/ui/avatar";
import { CardMedia, PostLink, usePostView, usePrefetchPost } from "@/entities/post";
import { SubscribeBell } from "@/features/subscribe";
import { cn } from "@/lib/utils";
import { CardFooter } from "./card-footer";

type PostCardTallProps = {
  post: PostSummary;
  /** The focused slide: full opacity; neighbours are dimmed. */
  active: boolean;
  onExpand: () => void;
  /** First slide — likely LCP: eager, high-priority image. */
  eager?: boolean;
};

/** Tall carousel card: long text with a fade, media at the bottom. */
export const PostCardTall = ({ post, active, onExpand, eager }: PostCardTallProps) => {
  const t = useTranslations("feed");
  const view = usePostView(post);
  const prefetch = usePrefetchPost();

  return (
    <article
      onClick={onExpand}
      onPointerEnter={() => active && prefetch(post.slug)}
      className={cn(
        "flex h-full cursor-pointer flex-col rounded-tile border border-ink/9 bg-surface px-5 pb-[18px] pt-5 shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_30px_60px_-30px_rgb(0_0_0/0.5)] transition duration-300 md:px-[22px]",
        !active && "scale-95 opacity-45",
      )}
    >
      <header className="flex items-center gap-2.5">
        <Avatar
          src={view.sourceAvatar}
          name={view.sourceName}
          className="size-[38px] shadow-[0_0_0_2px_var(--surface),0_0_0_4px_var(--accent-brand)]"
        />
        <div className="min-w-0 leading-tight">
          <b className="block truncate text-sm font-semibold">{view.sourceName}</b>
          <span className="text-xs text-muted-foreground">{view.time}</span>
        </div>
        <SubscribeBell post={post} />
        <span className="ml-auto shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-xs-plus font-semibold text-muted-foreground">
          {view.category}
        </span>
      </header>

      {view.cardTitle && (
        <h3 className="mb-2 mt-4 line-clamp-3 text-[19px] leading-tight md:text-[22px]">
          <PostLink slug={post.slug}>{view.cardTitle}</PostLink>
        </h3>
      )}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <p className={cn("text-15 leading-relaxed", view.cardTitle ? "text-ink/80" : "mt-4 text-foreground")}>{view.cardExcerpt}</p>
        <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-surface from-60% to-transparent pt-10 text-13 font-semibold text-brand">
          {t("readMore")}
        </span>
      </div>

      {view.preview && (
        <div className="relative mt-3.5 h-[180px] shrink-0 overflow-hidden rounded-[14px] bg-surface-2 md:h-[230px]">
          <CardMedia
            urls={post.mediaUrls}
            poster={post.posterUrl}
            author={{ name: view.sourceName, photoUrl: view.sourceAvatar }}
            alt={view.title || view.sourceName}
            sizes="520px"
            box={2}
            eager={eager}
          />
        </div>
      )}

      <CardFooter post={post} className="mt-3.5" />
    </article>
  );
};
