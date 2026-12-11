import type { PostOrigin } from "@/types/api";

/** Where an author post was published: their Telegram channel or X. News (WEB/DATA) have no platform. */
export type PostPlatform = "telegram" | "x";

/** Posts taken from X travel the TG flow with channel id "x": slug tg-x-<post id> (parser/src/x/run.ts). */
const X_SLUG_PREFIX = "tg-x-";

export const postPlatform = (post: { origin: PostOrigin; slug: string }): PostPlatform | null => {
  if (post.origin !== "TG") return null;
  return post.slug.startsWith(X_SLUG_PREFIX) ? "x" : "telegram";
};
