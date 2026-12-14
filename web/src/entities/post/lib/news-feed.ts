// web/src/entities/post/lib/news-feed.ts — is a post one the news feed shows («Новости», GET /posts?from=news)? Mirrors the
// API's NEWS_FEED_WHERE (api/src/lib/postDto.ts): our articles only — every TG/X post (players', media channels, X) is the
// «Лента» strip. «Читатель» counts only these (the server re-checks).
import type { PostOrigin } from "@/types/api";

export type NewsFeedPostFields = { origin: PostOrigin; slug: string; player: unknown };

export const isNewsFeedPost = (post: NewsFeedPostFields): boolean => post.origin !== "TG";
