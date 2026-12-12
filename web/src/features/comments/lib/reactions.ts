import type { CommentReaction } from "@/types/api";

type CommentEmoji = CommentReaction["emoji"];

/** Emoji a comment can get, in display order (mirrors COMMENT_REACTIONS in the API; today only ❤️ = like). */
export const COMMENT_EMOJI = ["❤️"] as const satisfies readonly CommentEmoji[];

const order = (emoji: CommentEmoji) => (COMMENT_EMOJI as readonly CommentEmoji[]).indexOf(emoji);

/** My toggle of one emoji: put it (+1, mine) or take it back (-1, not mine); entries at 0 are dropped. */
export const toggleReaction = (reactions: CommentReaction[], emoji: CommentEmoji): CommentReaction[] => {
  const current = reactions.find((r) => r.emoji === emoji);
  if (!current) {
    return [...reactions, { emoji, count: 1, mine: true }].sort((a, b) => order(a.emoji) - order(b.emoji));
  }
  const next = current.mine
    ? { emoji, count: current.count - 1, mine: false }
    : { emoji, count: current.count + 1, mine: true };
  return reactions.flatMap((r) => (r.emoji !== emoji ? [r] : next.count > 0 ? [next] : []));
};
