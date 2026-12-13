"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import type { Comment } from "@/types/api";
import { UserAvatar, UserName, lookOf } from "@/entities/user";
import { formatRelative } from "@/lib/format";
import { useNow } from "@/shared/lib";
import { CommentReactions } from "./comment-reactions";
import { DeleteCommentButton } from "./delete-comment-button";
import { ReportCommentButton } from "./report-comment-button";

type CommentRowProps = {
  postId: string;
  comment: Comment;
  onReply: (name: string) => void;
};

/** One comment: avatar, name (+ «автор» badge), text, age, ❤️, reply and delete (own) / report (others'). */
export const CommentRow = ({ postId, comment, onReply }: CommentRowProps) => {
  const t = useTranslations("comments");
  const tFeed = useTranslations("feed");
  const format = useFormatter();
  const now = useNow();
  const { data: session } = useSession();
  const name = comment.user.name ?? t("anonymous");

  return (
    <li className="flex gap-3">
      <UserAvatar src={comment.user.image} name={name} look={lookOf(comment.user)} size={32} />
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] leading-snug break-words">
          <UserName name={name} look={lookOf(comment.user)} className="mr-1.5 font-semibold" />
          {comment.isAuthor && (
            <span className="mr-1.5 inline-block rounded-full bg-brand/18 px-1.5 py-px align-[1px] text-2xs font-semibold tracking-wide text-brand uppercase">
              {t("author")}
            </span>
          )}
          <span className="whitespace-pre-line">{comment.text}</span>
        </p>
        <div className="mt-1 flex items-center gap-3.5 text-xs text-muted-foreground">
          {now !== null && <span>{formatRelative(format, comment.createdAt, now, tFeed("justNow"))}</span>}
          <CommentReactions postId={postId} comment={comment} />
          <button
            type="button"
            onClick={() => onReply(name)}
            className="cursor-pointer font-semibold transition-colors hover:text-foreground"
          >
            {t("reply")}
          </button>
          {comment.isMine ? (
            <DeleteCommentButton postId={postId} commentId={comment.id} />
          ) : (
            session && <ReportCommentButton commentId={comment.id} />
          )}
        </div>
      </div>
    </li>
  );
};
