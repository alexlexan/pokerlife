"use client";

import { useMemo } from "react";
import type { PlayerDetail, PlayerPost, PostSummary } from "@/types/api";
import { PostGridTile } from "@/components/players/post-grid-tile";
import { useOpenPost } from "@/components/feed/use-open-post";

type PlayerRef = Pick<PlayerDetail, "id" | "slug" | "nameEn" | "nameRu" | "photoUrl">;

/** Player post → feed summary shape, so the post modal can show it at once (it fetches the full post itself). */
function toPost(post: PlayerPost, player: PlayerRef): PostSummary {
  return { ...post, player, mediaSource: null };
}

/** Instagram-style grid of the player's posts; a tile opens the post modal. */
export function PlayerPosts({ posts, player }: { posts: PlayerPost[]; player: PlayerRef }) {
  const list = useMemo(() => posts.map((p) => toPost(p, player)), [posts, player]);
  const openPost = useOpenPost(`player:${player.slug}`, list);

  return (
    <div className="-mx-4 grid grid-cols-3 gap-0.5 md:mx-0 md:gap-1.5">
      {posts.map((post, i) => (
        <PostGridTile key={post.id} post={post} onClick={() => openPost(i)} />
      ))}
    </div>
  );
}
