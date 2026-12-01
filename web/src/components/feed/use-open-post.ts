"use client";

import { useCallback, useEffect } from "react";
import type { PostSummary } from "@/types/api";
import { useRouter } from "@/i18n/navigation";
import { PostLists } from "@/lib/post-lists";

/**
 * The lists posts were opened from, for the modal's prev/next. Module-level on purpose: the opening
 * page (feed, player…) and the @modal slot are separate trees that share only this.
 */
export const postLists = new PostLists<PostSummary>();

export const postHref = (slug: string) => `/posts/${slug}`;

/**
 * Opens posts of one list in the modal: navigates to /posts/<slug> (the @modal slot intercepts it over
 * the current page) and remembers the list for prev/next.
 * `posts` given → the list stays live while the page is mounted (the feed loading more pages);
 * otherwise pass the list to `open` and it is remembered as it was at that moment.
 */
export function useOpenPost(key: string, posts?: readonly PostSummary[], onNearEnd?: () => void) {
  const router = useRouter();

  useEffect(() => {
    if (!posts) return;
    postLists.update(key, { posts, onNearEnd });
    // An unmounted page can't load more; keep its posts for Back into the modal.
    return () => postLists.update(key, { posts });
  }, [key, posts, onNearEnd]);

  return useCallback(
    (index: number, list?: readonly PostSummary[]) => {
      const all = list ?? posts;
      const post = all?.[index];
      if (!all || !post) return;
      postLists.open(key, { posts: all, onNearEnd: list ? undefined : onNearEnd });
      router.push(postHref(post.slug), { scroll: false });
    },
    [key, posts, onNearEnd, router],
  );
}
