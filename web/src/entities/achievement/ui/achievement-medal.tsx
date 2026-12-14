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
const OUTER = { sm: "size-[30px] p-0.5", md: "size-10 p-[3px]", lg: "size-14 p-1", xl: "size-[132px] p-[7px]" } as const;
const INNER = { sm: "size-4", md: "size-5", lg: "size-7", xl: "size-[66px]" } as const;

export type AchievementMedalProps = {
  icon: string;
  medal: Medal;
  /** sm 30 showcase, md 40 card, lg 56 toast, xl 132 moment */
  size: "sm" | "md" | "lg" | "xl";
  /** accessible name; without it the medal is decoration */
  label?: string;
  className?: string;
};

export const AchievementMedal = ({ icon, medal, size, label, className }: AchievementMedalProps) => (
  <span
    className={cn(
      "grid shrink-0 place-items-center rounded-full",
      OUTER[size],
      medal === "locked" && "opacity-45 grayscale",
      className,
    )}
    style={{ background: RING[medal] }}
    {...(label ? { role: "img", "aria-label": label, title: label } : { "aria-hidden": true })}
  >
    <span className="grid size-full place-items-center rounded-full bg-surface-2">
      <span
        className={INNER[size]}
        style={{ background: `url(/icons/achievements/${icon}.svg) center / contain no-repeat` }}
      />
    </span>
  </span>
);
