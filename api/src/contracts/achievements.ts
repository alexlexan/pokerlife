// api/src/contracts/achievements.ts — GET /achievements (catalog), GET /me/achievements, GET /me/achievements/unseen and
// POST /me/achievements/seen (routes/achievements.ts, routes/me-achievements.ts).
import { z } from "zod";

export const achievementSectionSchema = z.enum(["PREDICTIONS", "REGULARITY", "LEARNING", "COMMUNITY", "SITE", "SPECIAL"]);
export const achievementMedalSchema = z.enum(["locked", "bronze", "silver", "gold", "special"]);

export const achievementTierSchema = z.object({
  threshold: z.int(),
  points: z.int(),
  label: z.string().nullable().describe("Shown instead of the threshold (month-champion: «топ-100»)"),
  labelEn: z.string().nullable(),
});

export const achievementSchema = z.object({
  key: z.string(),
  number: z.int().describe("The design's card number (gaps = part 5b)"),
  section: achievementSectionSchema,
  icon: z.string().describe("fluent-emoji name: /icons/achievements/<icon>.svg"),
  rarity: z.enum(["standard", "special"]),
  secret: z.boolean(),
  quest: z.boolean().describe("Opt-in quest: counted only after «Взять»"),
  soon: z.boolean().describe("«скоро»: not earnable yet, not in total"),
  dailyCap: z.int().nullable().describe("Quests: marks counted per day (UTC date); null for the others"),
  title: z.string().nullable().describe("null: a secret one not earned by this viewer"),
  titleEn: z.string().nullable(),
  description: z.string().nullable(),
  descriptionEn: z.string().nullable(),
  tiers: z.array(achievementTierSchema),
});

export const achievementsSchema = z.object({
  total: z.int().describe("Earnable achievements (soon ones excluded)"),
  totalPoints: z.int(),
  sections: z.array(achievementSectionSchema),
  items: z.array(achievementSchema),
});

export const myAchievementSchema = z.object({
  key: z.string(),
  progress: z.int().describe("whole-season: this season's count (0 when the row is from a past season)"),
  current: z.int().describe("Streaks (regular, sniper): the current run; whole-season: the season (UTC year) of progress"),
  tier: z.int(),
  taken: z.boolean().describe("Quest taken («Взять» pressed, not dropped or finished)"),
  today: z.int().describe("Quests: marks counted today (UTC date), against the catalog's dailyCap; 0 for the others"),
  medal: achievementMedalSchema,
  tierAt: z.string().nullable().describe("When the tier last went up"),
});

export const myAchievementsSchema = z.object({
  items: z.array(myAchievementSchema).describe("Only achievements with progress; absent = 0"),
  revealed: z.array(achievementSchema).describe("Earned secret achievements, with their texts"),
  showcase: z.array(z.string()).max(3).describe("Keys for the /me showcase, best first"),
  earned: z.int().describe("Points earned from achievements"),
  registeredAt: z.string().describe("When I signed up (ISO): the «Год с нами» countdown"),
});

export const noticeLevelSchema = z.enum(["quiet", "shine", "moment"]);

export const unseenAchievementSchema = z.object({
  key: z.string(),
  tier: z.int().describe("The tier reached (the highest, when several were reached before it was shown)"),
  fromTier: z.int().describe("The tier announced before (seenTier)"),
  medal: achievementMedalSchema,
  // quiet toast 6 s / shine toast 8 s / full-screen moment (no .describe: the generated type keeps the NoticeLevel name)
  level: noticeLevelSchema,
  points: z.int().describe("Points of tiers fromTier+1..tier"),
  done: z.string().describe("What was done (the tier's text), RU"),
  doneEn: z.string(),
  next: z.object({
    medal: achievementMedalSchema,
    left: z.int().nullable().describe("How much is left; null for labelled tiers"),
    label: z.string().nullable(),
    labelEn: z.string().nullable(),
  }).nullable().describe("The next tier; null at the last one"),
  holders: z.int().nullable().describe("Special ones: how many people have it (me included); null for the others"),
  tierAt: z.string().nullable(),
  // the achievement with its texts, secret ones revealed: I earned it (no .describe: keeps the Achievement name)
  achievement: achievementSchema,
});

export const unseenAchievementsSchema = z.object({
  items: z.array(unseenAchievementSchema).max(20).describe("Oldest first"),
});

export const seenAchievementsBodySchema = z.object({
  items: z.array(z.object({ key: z.string().max(40), tier: z.int().min(1).max(10) })).min(1).max(50),
});

export const seenAchievementsSchema = z.object({ ok: z.literal(true) });
