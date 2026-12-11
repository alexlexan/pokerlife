import type { AnyPost } from "@/types/api";
import { CommentButton } from "@/features/comments";
import { LikeButton, LikesCount } from "@/features/like-post";

type PostActionsProps = {
  post: AnyPost;
  onComment: () => void;
};

/** Instagram-style action bar: big heart and comment icons, then «N отметок „Нравится“». */
export const PostActions = ({ post, onComment }: PostActionsProps) => (
  <div className="px-4 pt-3 pb-2">
    <div className="flex items-center gap-4">
      <LikeButton post={post} size="lg" />
      <CommentButton onClick={onComment} />
    </div>
    <LikesCount post={post} />
  </div>
);
