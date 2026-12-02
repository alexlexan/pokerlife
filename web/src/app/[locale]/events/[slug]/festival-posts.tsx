"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { PostSummary } from "@/types/api";
import { PostCard } from "@/components/feed/post-card";
import { useOpenPost } from "@/components/feed/use-open-post";

const OpenPost = createContext<{ posts: PostSummary[]; open: (i: number) => void }>({ posts: [], open: () => {} });

/** Holds the festival's posts for the post modal (one festival page is mounted at a time, hence one list key); the cards below it (news tab, schedule sidebar) open it. */
export function FestivalPosts({ posts, children }: { posts: PostSummary[]; children: ReactNode }) {
  const open = useOpenPost("festival", posts);

  return (
    <OpenPost.Provider value={{ posts, open }}>
      {children}
    </OpenPost.Provider>
  );
}

/** The festival post at `index` as a feed card that opens the modal. */
export function FestivalPostCard({ index }: { index: number }) {
  const { posts, open } = useContext(OpenPost);
  const post = posts[index];
  return post ? <PostCard post={post} onExpand={() => open(index)} /> : null;
}
