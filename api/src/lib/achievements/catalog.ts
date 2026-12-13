// api/src/lib/achievements/catalog.ts — every achievement (part 5a: 20 of the design's 28; #28 GOAT is not in 5a). Code, not a table.
// Design: Doop «§ 8 Очки» dcNNcTIh2C; `number` = the card's number there. Part 5b (11, 14–16, 23–25) adds entries
// here plus one trigger call each — nothing else changes.

export type AchievementSection = "PREDICTIONS" | "REGULARITY" | "LEARNING" | "COMMUNITY" | "SPECIAL";
export type AchievementRarity = "standard" | "special";

export interface AchievementTier {
  /** progress needed */
  threshold: number;
  /** points credited once when this tier is reached */
  points: number;
  /** shown instead of the threshold (month-champion: «топ-100») */
  label?: string;
  labelEn?: string;
}

export interface Achievement {
  key: string;
  number: number;
  section: AchievementSection;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  /** ascending thresholds */
  tiers: readonly AchievementTier[];
  /** fluent-emoji icon name: web/public/icons/achievements/<icon>.svg */
  icon: string;
  /** special = the special ring once earned (design `.m.u`) */
  rarity: AchievementRarity;
  /** title and description hidden until earned */
  secret?: boolean;
}

export const SECTIONS: readonly AchievementSection[] = ["PREDICTIONS", "REGULARITY", "LEARNING", "COMMUNITY", "SPECIAL"];

const t = (threshold: number, points: number): AchievementTier => ({ threshold, points });

export const ACHIEVEMENTS: readonly Achievement[] = [
  // Прогнозы
  { key: "first-stake", number: 1, section: "PREDICTIONS", title: "Первый прогноз", titleEn: "First prediction",
    description: "Сделай первую ставку на любой рынок", descriptionEn: "Place your first stake on any market",
    tiers: [t(1, 20)], icon: "crossed-fingers", rarity: "standard" },
  { key: "bullseye", number: 2, section: "PREDICTIONS", title: "В точку", titleEn: "Bullseye",
    description: "Угадай исходы", descriptionEn: "Call outcomes right",
    tiers: [t(10, 40), t(50, 100), t(200, 300)], icon: "bullseye", rarity: "standard" },
  { key: "sniper", number: 3, section: "PREDICTIONS", title: "Снайпер", titleEn: "Sniper",
    description: "Угадай подряд, без промахов", descriptionEn: "Call it right several times in a row",
    tiers: [t(3, 40), t(5, 120), t(10, 400)], icon: "fire", rarity: "standard" },
  { key: "against-crowd", number: 4, section: "PREDICTIONS", title: "Против толпы", titleEn: "Against the crowd",
    description: "Угадай исход, на который поставили меньше 20% пула", descriptionEn: "Win on an outcome that had under 20% of the pool",
    tiers: [t(1, 80)], icon: "face-with-monocle", rarity: "standard" },
  { key: "big-stake", number: 5, section: "PREDICTIONS", title: "Крупная ставка", titleEn: "High roller",
    description: "Поставь 500+ очков на один рынок — и выиграй", descriptionEn: "Stake 500+ points on one market — and win",
    tiers: [t(1, 60)], icon: "money-mouth-face", rarity: "standard" },
  { key: "whole-festival", number: 6, section: "PREDICTIONS", title: "Весь фестиваль", titleEn: "Whole festival",
    description: "Сделай прогнозы на все рынки одной серии", descriptionEn: "Predict every market of one series",
    tiers: [t(1, 100)], icon: "game-die", rarity: "standard" },
  { key: "month-champion", number: 7, section: "PREDICTIONS", title: "Чемпион месяца", titleEn: "Champion of the month",
    description: "Место в рейтинге прогнозов за месяц", descriptionEn: "A place in the monthly predictions ranking",
    tiers: [
      { threshold: 1, points: 40, label: "топ-100", labelEn: "top 100" },
      { threshold: 2, points: 100, label: "топ-10", labelEn: "top 10" },
      { threshold: 3, points: 300, label: "№1", labelEn: "#1" },
    ],
    icon: "1st-place-medal", rarity: "special" },
  { key: "whole-season", number: 8, section: "PREDICTIONS", title: "Весь сезон", titleEn: "Whole season",
    description: "Сделай прогнозы на 5 разных серий за сезон (календарный год)", descriptionEn: "Predict 5 different series in one season (calendar year)",
    tiers: [t(5, 120)], icon: "calendar", rarity: "standard" },
  // Регулярность
  { key: "regular", number: 9, section: "REGULARITY", title: "Регуляр", titleEn: "Regular",
    description: "Забирай бонус дня несколько дней подряд", descriptionEn: "Claim the daily bonus several days in a row",
    tiers: [t(7, 20), t(30, 80), t(100, 300)], icon: "alarm-clock", rarity: "standard" },
  { key: "early-bird", number: 10, section: "REGULARITY", title: "Ранняя пташка", titleEn: "Early bird",
    description: "Забери бонус дня до 8:00 по МСК пять раз", descriptionEn: "Claim the daily bonus before 8:00 Moscow time five times",
    tiers: [t(5, 30)], icon: "rooster", rarity: "standard" },
  { key: "anniversary", number: 12, section: "REGULARITY", title: "Год с нами", titleEn: "A year with us",
    description: "Год со дня регистрации", descriptionEn: "One year since you signed up",
    tiers: [t(1, 200)], icon: "party-popper", rarity: "standard" },
  // Обучение
  { key: "quiz-master", number: 13, section: "LEARNING", title: "Знаток", titleEn: "Expert",
    description: "Пройди квиз «Кто выиграл?» без ошибок", descriptionEn: "Finish the «Who won?» quiz with no mistakes",
    tiers: [t(1, 20)], icon: "brain", rarity: "standard" },
  // Сообщество
  { key: "first-word", number: 17, section: "COMMUNITY", title: "Первое слово", titleEn: "First word",
    description: "Оставь первый комментарий", descriptionEn: "Post your first comment",
    tiers: [t(1, 10)], icon: "speech-balloon", rarity: "standard" },
  { key: "soul", number: 18, section: "COMMUNITY", title: "Душа компании", titleEn: "Life of the party",
    description: "Собери лайки на свои комментарии от разных людей", descriptionEn: "Collect likes on your comments from different people",
    tiers: [t(10, 20), t(100, 80), t(1000, 240)], icon: "red-heart", rarity: "standard" },
  { key: "recruiter", number: 19, section: "COMMUNITY", title: "Рекрутер", titleEn: "Recruiter",
    description: "Пригласи друзей по ссылке (друг заходил 3 дня)", descriptionEn: "Invite friends with your link (the friend came back on 3 days)",
    tiers: [t(1, 40), t(5, 160), t(20, 500)], icon: "handshake", rarity: "standard" },
  { key: "fan", number: 20, section: "COMMUNITY", title: "Фанат", titleEn: "Fan",
    description: "Подпишись на 10 игроков", descriptionEn: "Follow 10 players",
    tiers: [t(10, 20)], icon: "star-struck", rarity: "standard" },
  { key: "insider", number: 21, section: "COMMUNITY", title: "Свой человек", titleEn: "Insider",
    description: "Заполни профиль: аватар, ник, привяжи Telegram", descriptionEn: "Complete your profile: avatar, nickname, linked Telegram",
    tiers: [t(3, 30)], icon: "smiling-face-with-sunglasses", rarity: "standard" },
  { key: "bughunter", number: 22, section: "COMMUNITY", title: "Багхантер", titleEn: "Bug hunter",
    description: "Сообщи о проблеме, которую мы потом исправили", descriptionEn: "Report a problem that we then fixed",
    tiers: [t(1, 60), t(5, 200)], icon: "bug", rarity: "standard" },
  // Особые
  { key: "first-1000", number: 26, section: "SPECIAL", title: "Первые 1000", titleEn: "First 1000",
    description: "Зарегистрировался среди первой тысячи. Потом не получить", descriptionEn: "Signed up among the first thousand. Can't be earned later",
    tiers: [t(1, 60)], icon: "sparkles", rarity: "special" },
  { key: "run-good", number: 27, section: "SPECIAL", title: "Ран гуд", titleEn: "Run good",
    description: "Выиграй прогноз, на который поставили меньше 5% пула", descriptionEn: "Win on an outcome that had under 5% of the pool",
    tiers: [t(1, 200)], icon: "four-leaf-clover", rarity: "special", secret: true },
];

const BY_KEY = new Map(ACHIEVEMENTS.map((a) => [a.key, a]));
export const achievementByKey = (key: string): Achievement | undefined => BY_KEY.get(key);
export const maxTier = (a: Pick<Achievement, "tiers">): number => a.tiers.length;
export const TOTAL_POINTS = ACHIEVEMENTS.reduce((s, a) => s + a.tiers.reduce((n, x) => n + x.points, 0), 0);
