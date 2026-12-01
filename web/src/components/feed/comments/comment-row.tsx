"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import type { Comment } from "@/types/api";
import { Avatar } from "@/components/ui/avatar";
import { useNow } from "@/hooks/use-now";
import { useDeleteComment, useReportComment } from "@/hooks/use-comments";
import { formatRelative } from "@/lib/format";

interface Props {
  postId: string;
  comment: Comment;
  onReply: (name: string) => void;
}

export function CommentRow({ postId, comment, onReply }: Props) {
  const t = useTranslations("comments");
  const format = useFormatter();
  const now = useNow();
  const { data: session } = useSession();
  const remove = useDeleteComment(postId);
  const report = useReportComment();
  const [reported, setReported] = useState(false);
  const name = comment.user.name ?? t("anonymous");

  const handleReport = () => {
    setReported(true);
    report.mutate(comment.id, { onError: () => setReported(false) });
  };

  return (
    <li className="flex gap-3">
      <Avatar src={comment.user.image} name={name} className="size-8" />
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] leading-snug break-words">
          <b className="mr-1.5 font-semibold">{name}</b>
          {comment.isAuthor && (
            <span className="mr-1.5 inline-block rounded-full bg-brand/18 px-1.5 py-px align-[1px] text-[10px] font-semibold tracking-wide text-brand uppercase">
              {t("author")}
            </span>
          )}
          <span className="whitespace-pre-line">{comment.text}</span>
        </p>
        <div className="mt-1 flex items-center gap-3.5 text-xs text-muted-foreground">
          {now !== null && <span>{formatRelative(format, comment.createdAt, now)}</span>}
          <button
            type="button"
            onClick={() => onReply(name)}
            className="cursor-pointer font-semibold transition-colors hover:text-foreground"
          >
            {t("reply")}
          </button>
          {comment.isMine ? (
            <button
              type="button"
              onClick={() => remove.mutate(comment.id)}
              disabled={remove.isPending}
              className="cursor-pointer font-semibold transition-colors hover:text-destructive disabled:opacity-50"
            >
              {t("delete")}
            </button>
          ) : (
            session &&
            (reported ? (
              <span>{t("reported")}</span>
            ) : (
              <button
                type="button"
                onClick={handleReport}
                className="cursor-pointer font-semibold transition-colors hover:text-foreground"
              >
                {t("report")}
              </button>
            ))
          )}
        </div>
      </div>
    </li>
  );
}
