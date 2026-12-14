// api/src/contracts/quests.ts — opt-in quests (routes/me-quests.ts): my taken quests, take/drop, activity marks.
import { z } from "zod";
import { myAchievementSchema } from "./achievements";

export const questKeySchema = z.enum(["reader", "viewer", "fan-live", "night-session", "all-rules", "glossary"]);

export const questMarkSchema = z.object({
  key: questKeySchema,
  ref: z.string().min(1).max(80).regex(/^[A-Za-z0-9:_-]+$/)
    .describe("post id | stream id | festival id | game slug | term slug; night-session: s:<streamId> | f:<festivalId>"),
  start: z.boolean().optional().describe(
    "night-session only: the start mark (sent when the page opens). A mark without it is the final one: with no " +
    "valid start on the server it starts now and is answered too_fast (resend after retryIn)",
  ),
});

export const questMarksBodySchema = z.object({ items: z.array(questMarkSchema).min(1).max(20) });

export const questMarkStatusSchema = z.enum([
  "counted", "duplicate", "capped", "too_fast", "not_taken", "finished", "invalid", "not_live", "not_night", "started",
]);

export const questMarkResultSchema = z.object({
  key: z.string(),
  ref: z.string(),
  status: questMarkStatusSchema.describe(
    "Final except too_fast: the client never resends an answered mark. capped = over today's limit. " +
    "too_fast = the quest's pace has no slot yet (one per dwellSec of wall time), or a night-session mark came sooner " +
    "than dwellSec after its start (or a final one with no start yet): keep the mark, resend after retryIn. started = " +
    "night-session: the start mark of a ref this night, stored as its start; a mark of the same ref dwellSec later (same " +
    "night) counts",
  ),
  progress: z.int(),
  target: z.int().describe("The next tier's threshold (the last once all are reached)"),
  tier: z.int(),
  points: z.int().describe("Points credited by this batch for this quest (on its last counted mark)"),
  today: z.int().describe("Marks of this quest counted today (UTC date), after this batch"),
  dailyCap: z.int().describe("Today's limit of this quest (0: not a quest)"),
  retryIn: z.int().describe("too_fast: seconds until the quest's next mark slot; 0 otherwise"),
});

export const questMarksResultSchema = z.object({ results: z.array(questMarkResultSchema) });

export const myQuestSchema = z.object({
  key: questKeySchema,
  progress: z.int(),
  tier: z.int(),
  target: z.int(),
  today: z.int().describe("Marks counted today (UTC date)"),
  dailyCap: z.int().describe("Marks counted per day at most; today >= dailyCap = «на сегодня всё»"),
  dwellSec: z.int().describe("Seconds on the page before the site marks it (the server's pace: one mark slot per dwellSec)"),
});
export const myQuestsSchema = z.object({ taken: z.array(myQuestSchema).describe("Taken quests: the site marks only these") });

export const questToggleSchema = z.object({ item: myAchievementSchema });
