"use client";

import { useQuery } from "@tanstack/react-query";
import { storiesQuery } from "@/lib/queries";

export function useStories(opts: { limit?: number; player?: string } = {}) {
  return useQuery(storiesQuery(opts));
}
