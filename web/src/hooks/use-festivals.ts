"use client";

import { useQuery } from "@tanstack/react-query";
import { festivalsQuery } from "@/lib/queries";

export function useFestivals(status?: "UPCOMING" | "ONGOING" | "FINISHED") {
  return useQuery(festivalsQuery(status));
}
