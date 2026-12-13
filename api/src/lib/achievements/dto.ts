// api/src/lib/achievements/dto.ts — the catalog and a user's rows as the API shows them (contracts/achievements.ts).
import { ACHIEVEMENTS, SECTIONS, TOTAL_POINTS, type Achievement } from "./catalog";
import { shownProgress } from "./evaluate";
import { medalOf } from "./medal";

/** `reveal` = show a secret one's texts (the viewer earned it). */
export const achievementDto = (a: Achievement, reveal: boolean) => {
  const hide = !!a.secret && !reveal;
  return {
    key: a.key, number: a.number, section: a.section, icon: a.icon, rarity: a.rarity, secret: !!a.secret,
    title: hide ? null : a.title, titleEn: hide ? null : a.titleEn,
    description: hide ? null : a.description, descriptionEn: hide ? null : a.descriptionEn,
    tiers: a.tiers.map((t) => ({ threshold: t.threshold, points: t.points, label: t.label ?? null, labelEn: t.labelEn ?? null })),
  };
};

export const catalogDto = () => ({
  total: ACHIEVEMENTS.length,
  totalPoints: TOTAL_POINTS,
  sections: [...SECTIONS],
  items: ACHIEVEMENTS.map((a) => achievementDto(a, false)),
});

type StoredRow = { key: string; progress: number; current: number; tier: number; tierAt: Date | null };

/** One of my rows: the medal of its tier; «Весь сезон» shows only this season's progress (evaluate.ts shownProgress). */
export const myRowDto = (a: Achievement, r: StoredRow, now: Date) => ({
  key: r.key, progress: shownProgress(r.key, r, now), current: r.current, tier: r.tier,
  medal: medalOf(a, r.tier), tierAt: r.tierAt?.toISOString() ?? null,
});
