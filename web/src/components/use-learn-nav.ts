"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { hasLearnVideosQuery } from "@/entities/learn-video";
import { learnNav } from "@/components/learn-nav";
import type { Locale } from "@/lib/seo";

/** The «Обучение» menu; without an answer from the API it simply has no «Видео». */
export const useLearnNav = () => {
  const { data } = useQuery(hasLearnVideosQuery(useLocale() as Locale));
  return learnNav(data ?? false);
};
