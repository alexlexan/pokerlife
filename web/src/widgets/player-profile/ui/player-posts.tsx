"use client";

import { useMemo } from "react";
import { useLocale } from "next-intl";
import type { PlayerDetail, PlayerPost, PostSummary } from "@/types/api";
import { PostGridTile } from "@/entities/post";
import { useRememberPostList } from "@/features/open-post";
import { localName } from "@/lib/derive";

export type PlayerRef = Pick<PlayerDetail, "id" | "slug" | "nameEn" | "nameRu" | "photoUrl">;

type PlayerPostsProps = {
  posts: PlayerPost[];
  player: PlayerRef;
};

/** Player post → feed summary shape, so the post modal can show it at once (it fetches the full post itself). */
const toSummary = (post: PlayerPost, player: PlayerRef): PostSummary => ({ ...post, player, mediaSource: null, festival: null });

/** Instagram-style grid of the player's posts; a tile is a link to the post, opened in the modal (prev/next walks this grid). */
export const PlayerPosts = ({ posts, player }: PlayerPostsProps) => {
  const locale = useLocale();
  const list = useMemo(() => posts.map((p) => toSummary(p, player)), [posts, player]);
  const remember = useRememberPostList(`player:${player.slug}`, list);
  const author = useMemo(() => ({ name: localName(player, locale), photoUrl: player.photoUrl }), [locale, player]);

  return (
    <div className="-mx-4 grid grid-cols-3 gap-0.5 md:mx-0 md:gap-1.5">
      {posts.map((post) => (
        <PostGridTile key={post.id} post={post} author={author} onOpen={() => remember()} />
      ))}
    </div>
  );
};
