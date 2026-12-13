// web/src/entities/achievement/ui/achievement-medal.tsx — the round medal: ring by medal (design dcNNcTIh2C `.m`), fluent-emoji icon.
import type { AchievementMedal as Medal } from "@/types/api";
import { cn } from "@/lib/utils";

const BRONZE = "conic-gradient(#C98A55,#7A4A22,#E6B48A,#7A4A22,#C98A55)";
const RING: Record<Medal, string> = {
  locked: BRONZE,
  bronze: BRONZE,
  silver: "conic-gradient(#E8EEF5,#8C99A8,#FFFFFF,#8C99A8,#E8EEF5)",
  gold: "conic-gradient(#F7D774,#B8862B,#FFF1B8,#B8862B,#F7D774)",
  special: "conic-gradient(#FF3D8B,#FFB547,#A675FF,#FF3D8B)",
};

export type AchievementMedalProps = {
  icon: string;
  medal: Medal;
  /** md = 40 px card medal, sm = 30 px showcase medal */
  size: "sm" | "md";
  /** accessible name; without it the medal is decoration */
  label?: string;
  className?: string;
};

export const AchievementMedal = ({ icon, medal, size, label, className }: AchievementMedalProps) => (
  <span
    className={cn(
      "grid shrink-0 place-items-center rounded-full",
      size === "md" ? "size-10 p-[3px]" : "size-[30px] p-0.5",
      medal === "locked" && "opacity-45 grayscale",
      className,
    )}
    style={{ background: RING[medal] }}
    {...(label ? { role: "img", "aria-label": label, title: label } : { "aria-hidden": true })}
  >
    <span className="grid size-full place-items-center rounded-full bg-surface-2">
      <span
        className={size === "md" ? "size-5" : "size-4"}
        style={{ background: `url(/icons/achievements/${icon}.svg) center / contain no-repeat` }}
      />
    </span>
  </span>
);
