"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { PostSummary } from "@/types/api";
import { PostCard } from "@/components/feed/post-card";
import { PostModal } from "@/components/feed/post-modal";

const OpenPost = createContext<{ posts: PostSummary[]; open: (i: number) => void }>({ posts: [], open: () => {} });

/** Holds the festival's posts and the open post modal; the cards below it (news tab, schedule sidebar) open it. */
export function FestivalPosts({ posts, children }: { posts: PostSummary[]; children: ReactNode }) {
  const [openPost, setOpenPost] = useState<number | null>(null);
  const open = openPost !== null ? posts[openPost] : undefined;

  return (
    <OpenPost.Provider value={{ posts, open: setOpenPost }}>
      {children}
      {/* D9: the modal moves to the intercepting route; this local state goes then. */}
      {openPost !== null && open && (
        <PostModal
          post={open}
          onClose={() => setOpenPost(null)}
          onPrev={openPost > 0 ? () => setOpenPost(openPost - 1) : undefined}
          onNext={openPost < posts.length - 1 ? () => setOpenPost(openPost + 1) : undefined}
        />
      )}
    </OpenPost.Provider>
  );
}

/** The festival post at `index` as a feed card that opens the modal. */
export function FestivalPostCard({ index }: { index: number }) {
  const { posts, open } = useContext(OpenPost);
  const post = posts[index];
  return post ? <PostCard post={post} onExpand={() => open(index)} /> : null;
}
