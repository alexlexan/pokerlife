"use client";

import { useTranslations } from "next-intl";
import type { PostSummary } from "@/types/api";
import { Avatar } from "@/components/ui/avatar";
import { Tile } from "@/components/ui/tile";
import { CardMedia, PostLink, usePostView, usePrefetchPost } from "@/entities/post";
import { SubscribeBell } from "@/features/subscribe";
import { cn } from "@/lib/utils";
import { CardFooter } from "./card-footer";
import { GridCardText } from "./grid-card-text";

type PostCardProps = {
  post: PostSummary;
  onExpand: () => void;
  /** First card in the feed — likely LCP, so fetch its image eagerly at high priority. */
  eager?: boolean;
};

/**
 * Grid card: media on top, glass category, title + excerpt, likes.
 * Cards in a row share the tallest card's height; the text fills it and is cut on a whole line.
 */
export const PostCard = ({ post, onExpand, eager }: PostCardProps) => {
  const t = useTranslations("feed");
  const view = usePostView(post);
  const prefetch = usePrefetchPost();
  const media = Boolean(view.preview);
  const category = (className: string) => (
    <span className={cn("rounded-full px-2.5 py-1 text-xs-plus font-semibold", className)}>{view.category}</span>
  );

  return (
    <Tile
      as="article"
      onClick={onExpand}
      onPointerEnter={() => prefetch(post.slug)}
      onFocus={() => prefetch(post.slug)}
      className="group flex h-full cursor-pointer flex-col shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_20px_40px_-24px_rgb(0_0_0/0.35)] transition-transform motion-safe:hover:-translate-y-[3px]"
    >
      {media && (
        <div className="relative aspect-[16/10] shrink-0 overflow-hidden bg-surface-2">
          <CardMedia
            urls={post.mediaUrls}
            poster={post.posterUrl}
            author={{ name: view.sourceName, photoUrl: view.sourceAvatar }}
            alt={view.title || view.sourceName}
            sizes="(min-width: 1024px) 400px, 100vw"
            box={16 / 10}
            eager={eager}
          />
          {category("glass absolute left-3.5 top-3.5")}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col p-5">
        <header className="flex items-center gap-2.5 text-13">
          <Avatar src={view.sourceAvatar} name={view.sourceName} className="size-[30px]" />
          <b className="truncate font-semibold">{view.sourceName}</b>
          <span className="shrink-0 text-xs text-muted-foreground">{view.time}</span>
          <SubscribeBell post={post} iconClassName="size-3.5" />
          {!media && category("ml-auto shrink-0 bg-surface-2 text-muted-foreground")}
        </header>

        <div className="mt-3 flex min-h-0 flex-1 flex-col">
          <GridCardText slug={post.slug} view={{ title: view.cardTitle, excerpt: view.cardExcerpt }} media={media} />
        </div>

        <CardFooter post={post} className="mt-4 shrink-0 border-t border-ink/8 pt-3.5">
          <span className={cn("font-semibold text-brand", !post.festival && "ml-auto")}>
            <PostLink slug={post.slug}>{t("read")}</PostLink>
          </span>
        </CardFooter>
      </div>
    </Tile>
  );
};
