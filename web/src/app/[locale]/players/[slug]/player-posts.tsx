"use client";

import { useState } from "react";
import type { PlayerDetail, PlayerPost, PostSummary } from "@/types/api";
import { PostGridTile } from "@/components/players/post-grid-tile";
import { PostModal } from "@/components/feed/post-modal";

type PlayerRef = Pick<PlayerDetail, "id" | "slug" | "nameEn" | "nameRu" | "photoUrl">;

/** Player post → feed summary shape, so the shared PostModal can open it (it fetches the full post itself). */
function toPost(post: PlayerPost, player: PlayerRef): PostSummary {
  return { ...post, player, mediaSource: null };
}

/** Instagram-style grid of the player's posts; a tile opens the post modal. */
export function PlayerPosts({ posts, player }: { posts: PlayerPost[]; player: PlayerRef }) {
  const [openPost, setOpenPost] = useState<number | null>(null);
  const open = openPost !== null ? posts[openPost] : undefined;

  return (
    <>
      <div className="-mx-4 grid grid-cols-3 gap-0.5 md:mx-0 md:gap-1.5">
        {posts.map((post, i) => (
          <PostGridTile key={post.id} post={post} onClick={() => setOpenPost(i)} />
        ))}
      </div>

      {/* D9: the modal moves to the intercepting route; this local state goes then. */}
      {openPost !== null && open && (
        <PostModal
          post={toPost(open, player)}
          onClose={() => setOpenPost(null)}
          onPrev={openPost > 0 ? () => setOpenPost(openPost - 1) : undefined}
          onNext={openPost < posts.length - 1 ? () => setOpenPost(openPost + 1) : undefined}
        />
      )}
    </>
  );
}
