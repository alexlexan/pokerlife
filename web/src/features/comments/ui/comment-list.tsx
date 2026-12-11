"use client";

import { useTranslations } from "next-intl";
import type { CommentsQuery } from "../api/use-comments";
import { CommentRow } from "./comment-row";
import { CommentsSkeleton } from "./comments-skeleton";

type CommentListProps = {
  postId: string;
  query: CommentsQuery;
  onReply: (name: string) => void;
};

/** Comments oldest → newest with a «show more» pager. */
export const CommentList = ({ postId, query, onReply }: CommentListProps) => {
  const t = useTranslations("comments");
  const comments = query.data?.pages.flatMap((p) => p.items) ?? [];

  if (query.isLoading) return <CommentsSkeleton />;
  if (query.isError) return <p className="text-sm text-muted-foreground">{t("loadError")}</p>;
  if (comments.length === 0) return <p className="text-sm text-muted-foreground">{t("empty")}</p>;

  return (
    <div>
      <ul className="flex flex-col gap-4">
        {comments.map((c) => (
          <CommentRow key={c.id} postId={postId} comment={c} onReply={onReply} />
        ))}
      </ul>
      {query.hasNextPage && (
        <button
          type="button"
          onClick={() => query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
          className="mt-4 cursor-pointer text-13 font-semibold text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
        >
          {t("showMore")}
        </button>
      )}
    </div>
  );
};
