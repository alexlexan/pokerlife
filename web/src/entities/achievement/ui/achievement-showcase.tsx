"use client";
// web/src/entities/achievement/ui/achievement-showcase.tsx — up to 3 best medals (the API picks them) under the name on /me,
// linking to /achievements (the link is named by the medal titles). Renders nothing until there is something to show.
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useShowcase } from "../api/use-achievements";
import { AchievementMedal } from "./achievement-medal";

export type AchievementShowcaseProps = { className?: string };

export const AchievementShowcase = ({ className }: AchievementShowcaseProps) => {
  const t = useTranslations("achievements");
  const items = useShowcase();
  if (items.length === 0) return null;
  return (
    <Link href="/achievements" className={cn("flex w-fit gap-1.5 rounded-full", FOCUS_RING, className)}>
      {items.map((i) => (
        <AchievementMedal key={i.key} icon={i.icon} medal={i.medal} size="sm" label={i.title || t("secretTitle")} />
      ))}
    </Link>
  );
};
