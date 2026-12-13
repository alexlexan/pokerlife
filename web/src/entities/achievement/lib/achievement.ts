// web/src/entities/achievement/lib/achievement.ts — what an achievement card and the showcase show (pure).
import type { Achievement, AchievementMedal, MyAchievement, MyAchievements } from "@/types/api";

/** localStorage: the previous /achievements visit (ms), for the «new» mark. */
export const SEEN_STORAGE_KEY = "pl:achievements-seen";

export type CardProgress = {
  tier: number;
  medal: AchievementMedal;
  /** «22 / 50» toward the next tier (capped at the last); null for labelled tiers (month-champion) */
  count: { value: number; target: number } | null;
  /** bar fill 0..1: only while in progress on a counted achievement whose last step is above 1 */
  pct: number | null;
  /** every tier reached */
  received: boolean;
  /** anything counted at all (locked cards with nothing are dimmed) */
  started: boolean;
  /** the tier went up after the previous visit */
  isNew: boolean;
};

export const cardProgress = (a: Achievement, mine: MyAchievement | undefined, seenAt: number | null): CardProgress => {
  const tier = mine?.tier ?? 0;
  const progress = mine?.progress ?? 0;
  const last = a.tiers[a.tiers.length - 1];
  const counted = a.tiers.every((t) => t.label === null);
  const target = (a.tiers[tier] ?? last).threshold;
  const received = tier >= a.tiers.length;
  return {
    tier,
    medal: mine?.medal ?? "locked",
    count: counted ? { value: Math.min(progress, target), target } : null,
    pct: counted && !received && last.threshold > 1 && progress > 0 ? Math.min(progress / target, 1) : null,
    received,
    started: progress > 0 || tier > 0,
    isNew: !!mine?.tierAt && seenAt !== null && Date.parse(mine.tierAt) > seenAt,
  };
};

/** A card's quest side: «Взять», «N / M + Отказаться», finished (as any achievement), «скоро»; null = not a quest. */
export type QuestState = "take" | "taken" | "done" | "soon" | null;

export const questState = (a: Achievement, mine: MyAchievement | undefined): QuestState => {
  if (a.soon) return "soon";
  if (!a.quest) return null;
  if ((mine?.tier ?? 0) >= a.tiers.length) return "done";
  return mine?.taken ? "taken" : "take";
};

/** Today's marks of a taken quest against its daily limit: null when not taken or nothing counted today and not capped. */
export type QuestToday = { today: number; cap: number; capped: boolean };

export const questToday = (a: Achievement, mine: MyAchievement | undefined): QuestToday | null => {
  if (questState(a, mine) !== "taken" || !a.dailyCap || !mine || mine.today <= 0) return null;
  return { today: Math.min(mine.today, a.dailyCap), cap: a.dailyCap, capped: mine.today >= a.dailyCap };
};

/** «Получено N»: catalog achievements with at least one tier. */
export const earnedCount = (catalog: Achievement[], items: MyAchievement[]): number => {
  const keys = new Set(catalog.map((a) => a.key));
  return items.filter((i) => i.tier > 0 && keys.has(i.key)).length;
};

export type ShowcaseItem = { key: string; icon: string; medal: AchievementMedal; title: string };

/** The API's showcase keys as medals to draw; earned secrets come with their texts in `revealed`. */
export const showcaseItems = (
  catalog: Achievement[],
  mine: Pick<MyAchievements, "items" | "revealed" | "showcase">,
  locale: string,
): ShowcaseItem[] => {
  const all = new Map([...catalog, ...mine.revealed].map((a) => [a.key, a]));
  const medal = new Map(mine.items.map((i) => [i.key, i.medal]));
  return mine.showcase.flatMap((key) => {
    const a = all.get(key);
    if (!a) return [];
    return [{ key, icon: a.icon, medal: medal.get(key) ?? "locked", title: (locale === "en" ? a.titleEn : a.title) ?? "" }];
  });
};

const MSK_MS = 3 * 3600_000;
const DAY_MS = 24 * 3600_000;
/** Midnight (as UTC ms) of the Moscow calendar date of `ms`. */
const mskDay = (ms: number): number => Math.floor((ms + MSK_MS) / DAY_MS) * DAY_MS;

/**
 * «Год с нами» countdown: whole days from today's Moscow date to the Moscow date of sign-up + 1 year (29 February →
 * 1 March), as the API awards it; null once that day has come (the award lands with the daily job) or on a bad date.
 */
export const anniversaryDaysLeft = (registeredAt: string, now: number): number | null => {
  const signup = Date.parse(registeredAt);
  if (Number.isNaN(signup)) return null;
  const d = new Date(mskDay(signup));
  const due = Date.UTC(d.getUTCFullYear() + 1, d.getUTCMonth(), d.getUTCDate());
  const left = Math.round((due - mskDay(now)) / DAY_MS);
  return left > 0 ? left : null;
};
