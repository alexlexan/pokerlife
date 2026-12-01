"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useLocale } from "next-intl";
import { postsQuery, type PostsFilters } from "@/lib/queries";

export function usePosts(filters: PostsFilters = {}) {
  const { data: session } = useSession();
  const token = (session as { accessToken?: string } | null)?.accessToken;
  const locale = useLocale();

  return useInfiniteQuery({
    ...postsQuery(filters, locale, token),
    // Guest → user (session resolves after the SSR feed hydrates): keep showing the guest page
    // while the personalised one loads. A filter change still shows the skeleton.
    placeholderData: (previous, previousQuery) =>
      previousQuery && JSON.stringify(previousQuery.queryKey[1]) === JSON.stringify(filters) ? previous : undefined,
  });
}
