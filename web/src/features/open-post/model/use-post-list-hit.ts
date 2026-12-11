"use client";

import { useSyncExternalStore } from "react";
import { postLists } from "./use-open-post";

/** The post and its neighbours in the list it was opened from (live: the feed may load more meanwhile). */
export const usePostListHit = (slug: string) => {
  useSyncExternalStore(postLists.subscribe, postLists.getVersion, postLists.getVersion);
  return postLists.find(slug);
};
