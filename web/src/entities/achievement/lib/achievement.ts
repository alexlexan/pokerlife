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
