"use client";

import { useSyncExternalStore } from "react";
import { createLocalStore } from "@/lib/local-store";
import { DEFAULT_FEED_VIEW, FEED_VIEW_KEY, type FeedView } from "@/lib/feed-view";

export type { FeedView };

const store = createLocalStore<FeedView>(FEED_VIEW_KEY, DEFAULT_FEED_VIEW);

const write = store.write;

/**
 * The stored feed view, or null while it is unknown: on the server and during hydration (localStorage is not readable
 * there). Markup for null follows <html data-feed-view> through CSS (FEED_VIEW_SCRIPT), so the chosen view shows at once.
 */
export function useFeedView(): [FeedView | null, (view: FeedView) => void] {
  return [useSyncExternalStore(store.subscribe, store.read, () => null), write];
}
