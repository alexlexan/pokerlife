/** Comments: GET/POST /posts/:id/comments, DELETE /comments/:id, POST /comments/:id/report (routes/comments.ts). */
import { z } from "zod";
import { isoDate, str } from "./common";

export const commentSchema = z.object({
  id: z.string(),
  text: z.string(),
  createdAt: isoDate,
  isAuthor: z.boolean().describe("Written by the account linked to the post's player («Автор» badge)"),
  isMine: z.boolean(),
  user: z.object({ id: z.string(), name: str, image: str }),
});

/** GET /posts/:id/comments — oldest first. */
export const commentsPageSchema = z.object({
  items: z.array(commentSchema),
  nextCursor: str,
  total: z.int(),
});

export const commentDeletedSchema = z.object({ deleted: z.literal(true) });
export const commentReportedSchema = z.object({ reported: z.literal(true) });
