"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import type { Comment } from "@/types/api";
import { Avatar } from "@/components/ui/avatar";
import { useNow } from "@/hooks/use-now";
import { useDeleteComment, useReportComment } from "@/hooks/use-comments";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

/** How long the armed «Удалить?» waits for the second press. */
const CONFIRM_MS = 3000;

interface Props {
  postId: string;
  comment: Comment;
  onReply: (name: string) => void;
}

export function CommentRow({ postId, comment, onReply }: Props) {
  const t = useTranslations("comments");
  const tFeed = useTranslations("feed");
  const format = useFormatter();
  const now = useNow();
  const { data: session } = useSession();
  const remove = useDeleteComment(postId);
  const report = useReportComment();
  const [reported, setReported] = useState(false);
  // Delete asks once inline: the first press arms «Удалить?» for a few seconds, the second one deletes.
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (!confirming) return;
    const id = setTimeout(() => setConfirming(false), CONFIRM_MS);
    return () => clearTimeout(id);
  }, [confirming]);

  const handleDelete = () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    remove.mutate(comment.id);
  };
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
            <span className="mr-1.5 inline-block rounded-full bg-brand/18 px-1.5 py-px align-[1px] text-2xs font-semibold tracking-wide text-brand uppercase">
              {t("author")}
            </span>
          )}
          <span className="whitespace-pre-line">{comment.text}</span>
        </p>
        <div className="mt-1 flex items-center gap-3.5 text-xs text-muted-foreground">
          {now !== null && <span>{formatRelative(format, comment.createdAt, now, tFeed("justNow"))}</span>}
          <button
            type="button"
            onClick={() => onReply(name)}
            className="cursor-pointer font-semibold transition-colors hover:text-foreground"
          >
            {t("reply")}
          </button>
          {comment.isMine ? (
            <>
              <button
                type="button"
                onClick={handleDelete}
                onBlur={() => setConfirming(false)}
                onKeyDown={(e) => {
                  // Esc cancels the armed delete only (the modal stays open)
                  if (e.key === "Escape" && confirming) {
                    // React listens on document, so stopPropagation can't stop the
                    // modal's document listener; it checks defaultPrevented instead
                    e.preventDefault();
                    e.stopPropagation();
                    setConfirming(false);
                  }
                }}
                disabled={remove.isPending}
                aria-describedby={confirming ? `delete-hint-${comment.id}` : undefined}
                className={cn(
                  "cursor-pointer font-semibold transition-colors hover:text-destructive disabled:opacity-50",
                  confirming && "text-destructive",
                )}
              >
                {confirming ? t("deleteConfirm") : t("delete")}
              </button>
              <span id={`delete-hint-${comment.id}`} role="status" className="sr-only">
                {confirming ? t("deleteConfirmHint") : ""}
              </span>
            </>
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
