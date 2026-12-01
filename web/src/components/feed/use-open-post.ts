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
 * Keeps a list of posts in `postLists` for the modal's prev/next and returns `remember(list?)`, which
 * marks it as the list the next post is opened from. For real links to /posts/<slug> (the grid tiles):
 * call `remember` on a plain click and let the link navigate — the @modal slot intercepts it.
 * `posts` given → the list stays live while the page is mounted (the feed loading more pages);
 * otherwise pass the list to `remember` and it is kept as it was at that moment.
 */
export function useRememberPostList(key: string, posts?: readonly PostSummary[], onNearEnd?: () => void) {
  useEffect(() => {
    if (!posts) return;
    postLists.update(key, { posts, onNearEnd });
    // An unmounted page can't load more; keep its posts for Back into the modal.
    return () => postLists.update(key, { posts });
  }, [key, posts, onNearEnd]);

  return useCallback(
    (list?: readonly PostSummary[]) => {
      const all = list ?? posts;
      if (!all) return;
      postLists.open(key, { posts: all, onNearEnd: list ? undefined : onNearEnd });
    },
    [key, posts, onNearEnd],
  );
}

/**
 * Opens posts of one list in the modal: navigates to /posts/<slug> (the @modal slot intercepts it over
 * the current page) and remembers the list for prev/next (see useRememberPostList).
 */
export function useOpenPost(key: string, posts?: readonly PostSummary[], onNearEnd?: () => void) {
  const router = useRouter();
  const remember = useRememberPostList(key, posts, onNearEnd);

  return useCallback(
    (index: number, list?: readonly PostSummary[]) => {
      const post = (list ?? posts)?.[index];
      if (!post) return;
      remember(list);
      router.push(postHref(post.slug), { scroll: false });
    },
    [posts, remember, router],
  );
}
