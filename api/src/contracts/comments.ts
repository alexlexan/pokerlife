/** Comments: GET/POST /posts/:id/comments, DELETE /comments/:id, POST /comments/:id/report|reactions (routes/comments.ts). */
import { z } from "zod";
import { isoDate, str, userLookSchema } from "./common";
import { COMMENT_REACTIONS } from "../lib/comments/reactions";

/** One emoji on a comment; only emoji with count > 0, in COMMENT_REACTIONS order. */
export const commentReactionSchema = z.object({
  emoji: z.enum(COMMENT_REACTIONS),
  count: z.number().int().positive(),
  mine: z.boolean(),
});

export const commentSchema = z.object({
  id: z.string(),
  text: z.string(),
  createdAt: isoDate,
  isAuthor: z.boolean().describe("Written by the account linked to the post's player («Автор» badge)"),
  isMine: z.boolean(),
  user: z.object({ id: z.string(), name: str, image: str, look: userLookSchema }),
  reactions: z.array(commentReactionSchema),
});

/** GET /posts/:id/comments — oldest first. */
export const commentsPageSchema = z.object({
  items: z.array(commentSchema),
  nextCursor: str,
  total: z.int(),
});

export const commentDeletedSchema = z.object({ deleted: z.literal(true) });
export const commentReportedSchema = z.object({ reported: z.literal(true) });

/** POST /comments/:id/reactions — sets my reaction with this emoji on or off (idempotent). */
export const commentReactBodySchema = z.object({ emoji: z.enum(COMMENT_REACTIONS), on: z.boolean() });
export const commentReactResultSchema = z.object({ reactions: z.array(commentReactionSchema) });
