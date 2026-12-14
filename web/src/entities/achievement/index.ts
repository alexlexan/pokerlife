// web/src/entities/achievement/index.ts — achievements: catalog, my progress, medal, showcase. Import from "@/entities/achievement" only.
export { ACHIEVEMENTS_KEY, MY_ACHIEVEMENTS_KEY, MY_QUESTS_KEY, MY_UNSEEN_KEY, achievementsQuery } from "./api/queries";
export { useAchievements, useMarkSeen, useMyAchievements, useMyQuests, useShowcase, useUnseenAchievements } from "./api/use-achievements";
export {
  anniversaryDaysLeft, cardProgress, earnedCount, questState, questToday, showcaseItems, SEEN_STORAGE_KEY,
  type CardProgress, type QuestState, type QuestToday, type ShowcaseItem,
} from "./lib/achievement";
export { AchievementMedal } from "./ui/achievement-medal";
export { AchievementShowcase } from "./ui/achievement-showcase";
