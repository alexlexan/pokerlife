"use client";

import { useQuery } from "@tanstack/react-query";
import { streamsQuery } from "@/lib/queries";

export function useStreams() {
  return useQuery({ ...streamsQuery(), refetchInterval: 60_000 });
}
