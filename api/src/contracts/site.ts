/** Site numbers and feedback: GET /stats/site (routes/stats.ts), POST /feedback, POST /feedback/screenshot (routes/feedback.ts). */
import { z } from "zod";

/** GET /stats/site — the /partners page tiles (cached 10 min). */
export const siteStatsSchema = z.object({
  players: z.int(),
  postsLast30Days: z.int().describe("Posts published in the last 30 days"),
  festivals: z.int(),
  tgChannels: z.int().describe("Players with a Telegram channel + active media sources with one"),
});

/** POST /feedback → 201 (also for a honeypot hit: nothing saved). */
export const feedbackCreatedSchema = z.object({ ok: z.literal(true) });

/** POST /feedback/screenshot → 201: the image on our CDN, to send as `screenshotUrl`. */
export const feedbackScreenshotSchema = z.object({ url: z.string() });
