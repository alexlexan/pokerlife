"use client";

import { useQuery } from "@tanstack/react-query";
import { playerQuery, playersQuery } from "@/lib/queries";

export function usePlayers() {
  return useQuery(playersQuery());
}

export function usePlayer(slug: string) {
  return useQuery(playerQuery(slug));
}
