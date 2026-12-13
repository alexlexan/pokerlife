"use client";

import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Comment, CommentReaction } from "@/types/api";
import { cn } from "@/lib/utils";
import { useAuthGuard } from "@/shared/api";
import { COMMENT_EMOJI } from "../lib/reactions";
import { reactErrorKey } from "../model/comment-error";
import { useReactComment } from "../model/use-react-comment";

type CommentEmoji = CommentReaction["emoji"];

type CommentReactionsProps = {
  postId: string;
  comment: Comment;
};

type ReactionIconProps = {
  emoji: CommentEmoji;
  mine: boolean;
};

/** ❤️ is drawn as the lucide Heart (filled when mine), like the post's like; future emoji render as text. */
const ReactionIcon = ({ emoji, mine }: ReactionIconProps) =>
  emoji === "❤️" ? (
    <Heart aria-hidden className={cn("size-3.5", mine && "fill-current text-brand")} />
  ) : (
    <span aria-hidden>{emoji}</span>
  );

/**
 * Reactions of one comment in the action line: every allowed emoji plus any the comment already has (today just ❤️).
 * Others' comment: a toggle (guests are sent to sign in), a refused one says why. Own comment: a static count, nothing
 * when it is 0.
 */
export const CommentReactions = ({ postId, comment }: CommentReactionsProps) => {
  const t = useTranslations("comments");
  const guard = useAuthGuard();
  const react = useReactComment(postId, comment.id);
  const emojis = [...new Set<CommentEmoji>([...COMMENT_EMOJI, ...comment.reactions.map((r) => r.emoji)])];

  const buttons = emojis.map((emoji) => {
    const reaction = comment.reactions.find((r) => r.emoji === emoji);
    const count = reaction?.count ?? 0;
    const mine = reaction?.mine ?? false;

    if (comment.isMine) {
      if (count === 0) return null;
      return (
        <span key={emoji} className="flex items-center gap-1">
          <ReactionIcon emoji={emoji} mine={false} />
          <span aria-hidden className="num">{count}</span>
          <span className="sr-only">{t("likes", { count })}</span>
        </span>
      );
    }

    return (
      <button
        key={emoji}
        type="button"
        aria-pressed={mine}
        aria-disabled={react.isPending || undefined}
        aria-label={count > 0 ? t("likeWithCount", { count }) : t("like")}
        onClick={guard(() => {
          if (!react.isPending) react.mutate({ emoji, on: !mine });
        })}
        className={cn(
          "flex cursor-pointer items-center gap-1 font-semibold transition-colors hover:text-brand aria-disabled:cursor-default",
          mine && "text-brand",
        )}
      >
        <ReactionIcon emoji={emoji} mine={mine} />
        {count > 0 && <span className="num">{count}</span>}
      </button>
    );
  });

  return (
    <>
      {buttons}
      {react.error && (
        <span role="alert" className="text-destructive">
          {t(reactErrorKey(react.error))}
        </span>
      )}
    </>
  );
};
