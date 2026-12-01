/** Events: GET /events, GET /events/:slug (routes/events.ts). */
import { z } from "zod";
import { eventRowSchema, playerResultSchema, str } from "./common";
import { resultPlayerSchema } from "./festivals";

/** GET /events — an event with its podium (top 3). */
export const eventSchema = eventRowSchema.extend({
  results: z.array(
    playerResultSchema.extend({
      player: z.object({ slug: z.string(), nameEn: z.string(), nameRu: str, photoUrl: str }),
    }),
  ),
});

/** GET /events/:slug — an event with all its results. */
export const eventDetailSchema = eventRowSchema.extend({
  results: z.array(playerResultSchema.extend({ player: resultPlayerSchema })),
});
