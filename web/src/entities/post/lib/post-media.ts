/**
 * What a post shows in the page language. Images with Russian text (`mediaHiddenEn`, decided by the newsroom
 * translator — newsroom/guides/photos.md «Картинки на английской версии») are not shown on the English site; a post
 * that means nothing without them (`hideEn`) is left out of English lists. Both fields are optional so a response from
 * an older API (during a deploy) still renders.
 */
type MediaFields = { mediaUrls: string[]; mediaHiddenEn?: string[] };

/** The post's media for this locale: on `en` without the images that carry Russian text. */
export const postMedia = (post: MediaFields, locale: string): string[] => {
  if (locale !== "en" || !post.mediaHiddenEn?.length) return post.mediaUrls;
  const hidden = new Set(post.mediaHiddenEn);
  return post.mediaUrls.filter((u) => !hidden.has(u));
};

/** Lists in this locale: on `en` without the posts that mean nothing without their hidden images. */
export const visibleInLocale = <T extends { hideEn?: boolean }>(posts: T[], locale: string): T[] =>
  locale === "en" ? posts.filter((p) => !p.hideEn) : posts;
