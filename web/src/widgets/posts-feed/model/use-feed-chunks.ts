"use client";

import { useCallback, useState } from "react";
import { useMediaQuery, useSentinel } from "@/shared/lib";

/** Cards per chunk: 3 rows of the 3-column grid (lg+), else 6 cards (3 rows of 2 columns / 6 on a phone). SSR: 9. */
const useChunkSize = () => (useMediaQuery("(min-width: 1024px)", true) ? 9 : 6);

type FeedChunks = {
  /** How many of the loaded posts the grid shows. */
  limit: number;
  /** Callback ref for the sentinel under the grid: reaching it shows the next chunk. */
  sentinelRef: (node: HTMLElement | null) => void;
};

/**
 * The grid shows the feed a chunk at a time and adds a chunk when the bottom comes near; when the loaded posts
 * run out it asks for the next page (`loadMore`) before the reader gets there. A new `feedKey` (filters) starts
 * over at one chunk.
 */
export const useFeedChunks = (feedKey: string, loaded: number, loadMore: () => void): FeedChunks => {
  const step = useChunkSize();
  const [shown, setShown] = useState({ key: feedKey, chunks: 1 });
  const limit = (shown.key === feedKey ? shown.chunks : 1) * step;

  const showMore = useCallback(() => {
    if (limit < loaded) setShown((s) => ({ key: feedKey, chunks: (s.key === feedKey ? s.chunks : 1) + 1 }));
    // the next page arrives before the reader reaches the end of what is loaded
    if (limit + step >= loaded) loadMore();
  }, [limit, step, loaded, feedKey, loadMore]);

  const sentinelRef = useSentinel(showMore);

  return { limit, sentinelRef };
};
