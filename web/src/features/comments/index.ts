// Public API of the comments feature: import from "@/features/comments" only.
export { useComments, type CommentsQuery } from "./api/use-comments";
export { useCommentComposer } from "./model/use-comment-composer";
export { CommentInput, type CommentInputHandle } from "./ui/comment-input";
export { CommentList } from "./ui/comment-list";
export { CommentButton } from "./ui/comment-button";
