"use client";

import { createLocalStore } from "@/lib/local-store";

export type FeedView = "grid" | "carousel";

const store = createLocalStore<FeedView>("pl:feed-view", "carousel");

export function useFeedView(): [FeedView, (view: FeedView) => void] {
  return [store.useValue(), store.write];
}
