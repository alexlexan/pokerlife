// web/src/entities/achievement/index.ts — achievements: catalog, my progress, medal, showcase. Import from "@/entities/achievement" only.
export { ACHIEVEMENTS_KEY, MY_ACHIEVEMENTS_KEY, achievementsQuery } from "./api/queries";
export { useAchievements, useMyAchievements, useShowcase } from "./api/use-achievements";
export { anniversaryDaysLeft, cardProgress, earnedCount, showcaseItems, SEEN_STORAGE_KEY, type CardProgress, type ShowcaseItem } from "./lib/achievement";
export { AchievementMedal } from "./ui/achievement-medal";
export { AchievementShowcase } from "./ui/achievement-showcase";
