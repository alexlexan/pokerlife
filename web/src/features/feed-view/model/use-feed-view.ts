"use client";

import { useSyncExternalStore } from "react";
import { createLocalStore } from "@/lib/local-store";
import { DEFAULT_FEED_VIEW, FEED_VIEW_KEY, type FeedView } from "./feed-view";

const store = createLocalStore<FeedView>(FEED_VIEW_KEY, DEFAULT_FEED_VIEW);

/**
 * The stored feed view, or null while it is unknown: on the server and during hydration (localStorage is not readable
 * there). Markup for null follows <html data-feed-view> through CSS (FEED_VIEW_SCRIPT), so the chosen view shows at once.
 */
export const useFeedView = (): [FeedView | null, (view: FeedView) => void] => [
  useSyncExternalStore(store.subscribe, store.read, () => null),
  store.write,
];
