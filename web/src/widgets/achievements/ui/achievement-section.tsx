// One section of /achievements: heading + note, a grid of compact cards (1 / 2 / 3 columns at base / md / xl).
import { useTranslations } from "next-intl";
import type { Achievement, AchievementSection as Section, MyAchievement } from "@/types/api";
import { AchievementCard } from "./achievement-card";

export type AchievementSectionProps = {
  section: Section;
  items: Achievement[];
  mine: Map<string, MyAchievement>;
  seenAt: number | null;
  /** «Год с нами» countdown (days), null when not shown */
  anniversaryDays: number | null;
  /** my progress is still loading */
  minePending: boolean;
};

export const AchievementSection = ({ section, items, mine, seenAt, anniversaryDays, minePending }: AchievementSectionProps) => {
  const t = useTranslations("achievements.sections");
  if (items.length === 0) return null;
  return (
    <section className="mt-8" aria-labelledby={`ach-${section}`}>
      <h2 id={`ach-${section}`} className="flex items-baseline gap-2.5 font-display text-base tracking-[-0.02em] md:gap-3.5 md:text-xl">
        {t(`${section}.title`)}
        <span className="font-sans text-xs font-medium tracking-normal text-muted-foreground md:hidden">{t(`${section}.noteShort`)}</span>
        <span className="hidden font-sans text-[13.5px] font-medium tracking-normal text-muted-foreground md:inline">{t(`${section}.note`)}</span>
      </h2>
      <ul className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
        {items.map((a) => (
          <AchievementCard
            key={a.key}
            item={a}
            mine={mine.get(a.key)}
            seenAt={seenAt}
            countdown={a.key === "anniversary" ? anniversaryDays : null}
            minePending={minePending}
          />
        ))}
      </ul>
    </section>
  );
};
