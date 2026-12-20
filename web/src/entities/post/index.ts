// Public API of the post entity: import from "@/entities/post" only.
export { postsQuery, postStatsQuery, postDetailQuery, type PostsFilters } from "./api/queries";
export { usePosts } from "./api/use-posts";
export { usePostDetail, usePrefetchPost } from "./api/use-post-detail";
export { usePostStats } from "./api/use-post-stats";

export {
  setLikeState,
  nextLike,
  bumpComments,
  snapshotEngagement,
  restore,
  type Counters,
} from "./model/engagement";
export { usePostView, type PostView } from "./model/use-post-view";

export {
  isVideoUrl,
  postText,
  postCardText,
  postHeadline,
  postSeoTitle,
  postSourceName,
  postSourceAvatar,
  parseCredit,
} from "./lib/post-text";
export { postHref } from "./lib/post-href";
export { postPlatform, type PostPlatform } from "./lib/post-platform";
export { isNewsFeedPost, type NewsFeedPostFields } from "./lib/news-feed";
export { postMedia, visibleInLocale } from "./lib/post-media";

export { PostMedia } from "./ui/post-media";
export { MediaFrame } from "./ui/media-frame";
export { CardMedia } from "./ui/card-media";
export type { CardAuthor } from "./ui/author-cover";
export { PostLink } from "./ui/post-link";
export { PlatformIcon } from "./ui/platform-icon";
export { PostGridTile } from "./ui/post-grid-tile";
export { SeriesBadge } from "./ui/series-badge";
export { PostExtras } from "./ui/post-extras";
