"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useLocale } from "next-intl";
import { postsQuery, type PostsFilters } from "@/lib/queries";

/** Feed pages; the key ignores the session (see postsQuery), so a session appearing does not refetch the feed. */
export function usePosts(filters: PostsFilters = {}) {
  const { data: session } = useSession();
  const token = (session as { accessToken?: string } | null)?.accessToken;
  const locale = useLocale();
  return useInfiniteQuery(postsQuery(filters, locale, token));
}
