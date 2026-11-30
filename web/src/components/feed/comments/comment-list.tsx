"use client";

import { useTranslations } from "next-intl";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import type { CommentsPage } from "@/types/api";
import { CommentRow } from "./comment-row";

interface Props {
  postId: string;
  query: UseInfiniteQueryResult<InfiniteData<CommentsPage>>;
  onReply: (name: string) => void;
}

/** Comments oldest → newest with a «show more» pager. */
export function CommentList({ postId, query, onReply }: Props) {
  const t = useTranslations("comments");
  const comments = query.data?.pages.flatMap((p) => p.items) ?? [];

  if (query.isLoading) {
    return (
      <ul className="flex flex-col gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <li key={i} className="flex gap-3">
            <span className="size-8 shrink-0 animate-pulse rounded-full bg-surface-2" />
            <span className="h-8 flex-1 animate-pulse rounded-lg bg-surface-2" />
          </li>
        ))}
      </ul>
    );
  }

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
          className="mt-4 cursor-pointer text-[13px] font-semibold text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
        >
          {t("showMore")}
        </button>
      )}
    </div>
  );
}
