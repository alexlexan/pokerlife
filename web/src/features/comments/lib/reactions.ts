import type { CommentReaction } from "@/types/api";

type CommentEmoji = CommentReaction["emoji"];

/** Emoji a comment can get, in display order (mirrors COMMENT_REACTIONS in the API; today only ❤️ = like). */
export const COMMENT_EMOJI = ["❤️"] as const satisfies readonly CommentEmoji[];

const order = (emoji: CommentEmoji) => (COMMENT_EMOJI as readonly CommentEmoji[]).indexOf(emoji);

/**
 * My reaction with this emoji set on or off: putting it is +1 and mine, taking it back -1 and not mine; entries at 0
 * are dropped. Idempotent: on when it is already mine (or off when it is not) changes nothing.
 */
export const setReaction = (reactions: CommentReaction[], emoji: CommentEmoji, on: boolean): CommentReaction[] => {
  const current = reactions.find((r) => r.emoji === emoji);
  if ((current?.mine ?? false) === on) return reactions;
  if (!current) {
    return [...reactions, { emoji, count: 1, mine: true }].sort((a, b) => order(a.emoji) - order(b.emoji));
  }
  const next = { emoji, count: current.count + (on ? 1 : -1), mine: on };
  return reactions.flatMap((r) => (r.emoji !== emoji ? [r] : next.count > 0 ? [next] : []));
};
