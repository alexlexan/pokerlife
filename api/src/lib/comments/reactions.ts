// Reactions on comments: the allowed emoji and how per-comment counts are put together.
// More emoji later = one more entry in COMMENT_REACTIONS (no migration, no API change).
import type { z } from "zod";
// type-only: the contract imports COMMENT_REACTIONS from here, so a value import would be a cycle
import type { commentReactionSchema } from "../../contracts/comments";

/** Allowed reactions, in display order. ❤️ = «лайк». */
export const COMMENT_REACTIONS = ["❤️"] as const;
export type CommentEmoji = (typeof COMMENT_REACTIONS)[number];

export function isCommentEmoji(x: unknown): x is CommentEmoji {
  return typeof x === "string" && (COMMENT_REACTIONS as readonly string[]).includes(x);
}

/** One entry of a comment's `reactions` — the contract's type, so the two cannot drift. */
export type CommentReactionDto = z.infer<typeof commentReactionSchema>;

/**
 * Per-comment reactions from one `commentReaction.groupBy({ by: ["commentId", "emoji"], _count: true })` and the
 * viewer's own rows: every id gets a list (empty when none) in COMMENT_REACTIONS order, zero counts and emoji no longer
 * allowed are left out.
 */
export function summarize(
  groups: { commentId: string; emoji: string; _count: number }[],
  mine: { commentId: string; emoji: string }[],
  ids: string[],
): Map<string, CommentReactionDto[]> {
  const counts = new Map(groups.map((g) => [`${g.commentId}\n${g.emoji}`, g._count]));
  const own = new Set(mine.map((m) => `${m.commentId}\n${m.emoji}`));
  return new Map(
    ids.map((id) => [
      id,
      COMMENT_REACTIONS.flatMap((emoji) => {
        const count = counts.get(`${id}\n${emoji}`) ?? 0;
        return count > 0 ? [{ emoji, count, mine: own.has(`${id}\n${emoji}`) }] : [];
      }),
    ]),
  );
}
