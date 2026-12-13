// web/src/entities/post/lib/news-feed.ts — is a post one the news feed shows («Новости», GET /posts?from=news)? Mirrors the
// API's NEWS_FEED_WHERE (api/src/lib/postDto.ts): our articles and media TG channels — not players' own TG channels and
// not posts taken from X. «Читатель» counts only these (the server re-checks).
import type { PostOrigin } from "@/types/api";
import { postPlatform } from "./post-platform";

export type NewsFeedPostFields = { origin: PostOrigin; slug: string; player: unknown };

export const isNewsFeedPost = (post: NewsFeedPostFields): boolean =>
  post.origin !== "TG" || (post.player === null && postPlatform(post) !== "x");
