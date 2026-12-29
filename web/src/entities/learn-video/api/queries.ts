import { queryOptions } from "@tanstack/react-query";
import { ApiError, apiFetchWithError } from "@/lib/api";
import { TAG } from "@/lib/cache-tags";
import type { LearnVideoCard, LearnVideoDetail, LearnVideoLang } from "@/types/api";

const HOUR = 3600;

/** Visible videos of a language, newest first. `ttl` (server only): seconds in Next's data cache. */
export const fetchLearnVideos = (lang: LearnVideoLang, { limit, ttl }: { limit?: number; ttl?: number } = {}) =>
  apiFetchWithError<LearnVideoCard[]>(
    `/learn/videos?lang=${lang}${limit ? `&limit=${limit}` : ""}`,
    undefined,
    ttl === undefined ? undefined : { next: { revalidate: ttl, tags: [TAG.learnVideos] } },
  );

/** One video; `{ langs }` when it exists only in another language; null when nowhere. API down throws. */
export const fetchLearnVideo = async (slug: string, lang: LearnVideoLang): Promise<{ video: LearnVideoDetail } | { langs: LearnVideoLang[] } | null> => {
  try {
    const video = await apiFetchWithError<LearnVideoDetail>(`/learn/videos/${encodeURIComponent(slug)}?lang=${lang}`, undefined, {
      // the list's tag too: «related» changes with every new video
      next: { revalidate: HOUR, tags: [TAG.learnVideos, `learn-video:${slug}`] },
    });
    return { video };
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 404) throw e;
    return e.code === "other_language" ? { langs: (e.details?.langs ?? []) as LearnVideoLang[] } : null;
  }
};

/** Whether the language has any video: the menu shows «Видео» only then. */
export const hasLearnVideosQuery = (lang: LearnVideoLang) =>
  queryOptions({
    queryKey: ["learn-videos", "any", lang],
    queryFn: async () => (await fetchLearnVideos(lang, { limit: 1 })).length > 0,
    staleTime: HOUR * 1000,
  });
