"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useDeleteComment } from "../api/use-comments";
import { useArmedConfirm } from "../model/use-armed-confirm";

type DeleteCommentButtonProps = {
  postId: string;
  commentId: string;
};

/** «Удалить» → «Удалить?» → deleted: the first press arms it for a few seconds, the second one deletes. */
export const DeleteCommentButton = ({ postId, commentId }: DeleteCommentButtonProps) => {
  const t = useTranslations("comments");
  const remove = useDeleteComment(postId);
  const confirm = useArmedConfirm(() => remove.mutate(commentId));
  const hintId = `delete-hint-${commentId}`;

  return (
    <>
      <button
        type="button"
        onClick={confirm.press}
        onBlur={confirm.disarm}
        onKeyDown={(e) => {
          // Esc cancels the armed delete only (the modal stays open). React listens on document, so
          // stopPropagation can't stop the modal's document listener; it checks defaultPrevented instead.
          if (e.key === "Escape" && confirm.armed) {
            e.preventDefault();
            e.stopPropagation();
            confirm.disarm();
          }
        }}
        disabled={remove.isPending}
        aria-describedby={confirm.armed ? hintId : undefined}
        className={cn(
          "cursor-pointer font-semibold transition-colors hover:text-destructive disabled:opacity-50",
          confirm.armed && "text-destructive",
        )}
      >
        {confirm.armed ? t("deleteConfirm") : t("delete")}
      </button>
      <span id={hintId} role="status" className="sr-only">
        {confirm.armed ? t("deleteConfirmHint") : ""}
      </span>
    </>
  );
};
