"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { useAccessToken } from "@/shared/api";
import { postsQuery, type PostsFilters } from "./queries";

/** Feed pages; the key ignores the session (see postsQuery), so a session appearing does not refetch the feed. */
export const usePosts = (filters: PostsFilters = {}) => {
  const token = useAccessToken();
  const locale = useLocale();
  return useInfiniteQuery(postsQuery(filters, locale, token));
};
