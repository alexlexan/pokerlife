"use client";

import { useFormatter } from "next-intl";
import type { AnyPost, Post } from "@/types/api";
import { usePostStats, usePostView } from "@/entities/post";
import { useCommentComposer, useComments } from "@/features/comments";
import { formatDate } from "@/lib/format";
import { SITE_NAME } from "@/lib/seo";
import { useDocumentTitle, useIsDesktop } from "@/shared/lib";
import { useCommentsFold } from "../model/use-comments-fold";
import type { ModalNav } from "../model/use-modal-nav";
import { PostSheetDesktop } from "./post-sheet-desktop";
import { PostSheetMobile } from "./post-sheet-mobile";

type PostSheetProps = ModalNav & {
  post: AnyPost;
  full: Post | undefined;
};

/**
 * An opened post with its comments: the desktop overlay or the mobile sheet. While the post is open the tab shows
 * its title (same «<title> | PokerLife» as the post page; the intercepted route keeps the page underneath's).
 */
export const PostSheet = ({ post, full, ...nav }: PostSheetProps) => {
  const desktop = useIsDesktop();
  const format = useFormatter();
  const view = usePostView(post);
  const { commentsCount } = usePostStats(post);
  const comments = useComments(post.id);
  const fold = useCommentsFold();
  const { inputRef, focus, reply } = useCommentComposer(fold.open);

  useDocumentTitle(full ? `${view.seoTitle} | ${SITE_NAME}` : undefined);

  const shared = {
    post,
    full,
    view,
    comments,
    inputRef,
    onComment: focus,
    onReply: reply,
    total: comments.data?.pages[0]?.total ?? commentsCount,
    date: formatDate(format, post.createdAt, { day: "numeric", month: "long" }),
    ...nav,
  };

  return desktop ? (
    <PostSheetDesktop {...shared} />
  ) : (
    <PostSheetMobile {...shared} showComments={fold.showComments} onToggleComments={fold.toggle} />
  );
};
