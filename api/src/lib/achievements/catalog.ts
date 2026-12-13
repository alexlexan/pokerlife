// api/src/lib/achievements/catalog.ts — every achievement of the design (27; #28 GOAT is hidden). Code, not a table.
// Design: Doop «§ 8 Очки» dcNNcTIh2C; `number` = the card's number there. 5a: computed from stored data;
// 5b: opt-in quests (quest: true) counted from activity marks (lib/quests); «Микс-игрок» soon.

export type AchievementSection = "PREDICTIONS" | "REGULARITY" | "LEARNING" | "COMMUNITY" | "SITE" | "SPECIAL";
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
  /** an opt-in quest: counted only after «Взять» (lib/quests) */
  quest?: boolean;
  /** quests: marks counted per user per MSK date — well above real reading/watching, well below scripted farming */
  dailyCap?: number;
  /** quests: the minimum time on the page for one mark (seconds) — the site waits this long before marking, and the
   *  server earns the quest one mark slot per this much wall time (lib/quests/rules.ts paceTake), so a script can't
   *  mark faster than a person reads or watches */
  dwellSec?: number;
  /** shown as «скоро»: no button, no progress, not in the totals */
  soon?: boolean;
}

export const SECTIONS: readonly AchievementSection[] = ["PREDICTIONS", "REGULARITY", "LEARNING", "COMMUNITY", "SITE", "SPECIAL"];

const t = (threshold: number, points: number): AchievementTier => ({ threshold, points });

export const ACHIEVEMENTS: readonly Achievement[] = [
  // Прогнозы
  { key: "first-stake", number: 1, section: "PREDICTIONS", title: "Первый прогноз", titleEn: "First prediction",
    description: "Сделай первую ставку на любой рынок", descriptionEn: "Place your first stake on any market",
    tiers: [t(1, 20)], icon: "crossed-fingers", rarity: "standard" },
  { key: "bullseye", number: 2, section: "PREDICTIONS", title: "В точку", titleEn: "Bullseye",
    description: "Угадывай исходы", descriptionEn: "Get predictions right",
    tiers: [t(10, 40), t(50, 100), t(200, 300)], icon: "bullseye", rarity: "standard" },
  { key: "sniper", number: 3, section: "PREDICTIONS", title: "Снайпер", titleEn: "Sniper",
    description: "Угадай несколько исходов подряд", descriptionEn: "Get several predictions right in a row",
    tiers: [t(3, 40), t(5, 120), t(10, 400)], icon: "fire", rarity: "standard" },
  { key: "against-crowd", number: 4, section: "PREDICTIONS", title: "Против толпы", titleEn: "Against the crowd",
    description: "Угадай исход, на который поставили меньше 20% пула", descriptionEn: "Win on an outcome that had under 20% of the pool",
    tiers: [t(1, 80)], icon: "face-with-monocle", rarity: "standard" },
  { key: "big-stake", number: 5, section: "PREDICTIONS", title: "Крупная ставка", titleEn: "High roller",
    description: "Поставь 500+ очков на один рынок — и выиграй", descriptionEn: "Stake 500+ points on one market — and win",
    tiers: [t(1, 60)], icon: "money-mouth-face", rarity: "standard" },
  { key: "whole-festival", number: 6, section: "PREDICTIONS", title: "Весь фестиваль", titleEn: "Whole festival",
    description: "Сделай прогнозы на все рынки одной серии", descriptionEn: "Predict every market in a series",
    tiers: [t(1, 100)], icon: "game-die", rarity: "standard" },
  { key: "month-champion", number: 7, section: "PREDICTIONS", title: "Чемпион месяца", titleEn: "Champion of the month",
    description: "Попади в таблицу лидеров прогнозов за месяц", descriptionEn: "Make the monthly predictions leaderboard",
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
    description: "Пять раз забери бонус дня до 8:00 МСК", descriptionEn: "Claim the daily bonus before 8 a.m. Moscow time on five days",
    tiers: [t(5, 30)], icon: "rooster", rarity: "standard" },
  { key: "night-session", number: 11, section: "REGULARITY", title: "Ночная сессия", titleEn: "Night session",
    description: "Смотри эфир или онлайн-репортаж на сайте с 2:00 до 6:00 МСК", descriptionEn: "Watch a live stream or live coverage on the site, 2–6 a.m. Moscow time",
    tiers: [t(1, 10)], icon: "owl", rarity: "standard", quest: true, dailyCap: 1, dwellSec: 300 },
  { key: "anniversary", number: 12, section: "REGULARITY", title: "Год с нами", titleEn: "A year with us",
    description: "Год со дня регистрации", descriptionEn: "One year since you signed up",
    tiers: [t(1, 200)], icon: "party-popper", rarity: "standard" },
  // Обучение
  { key: "quiz-master", number: 13, section: "LEARNING", title: "Знаток", titleEn: "Expert",
    description: "Пройди квиз «Кто выиграл?» без ошибок", descriptionEn: "Get a perfect score on the “Who won?” quiz",
    tiers: [t(1, 20)], icon: "brain", rarity: "standard" },
  { key: "all-rules", number: 14, section: "LEARNING", title: "Все правила", titleEn: "All the rules",
    description: "Прочитай правила разных игр", descriptionEn: "Read the rules of different games",
    tiers: [t(3, 10), t(10, 20), t(20, 40)], icon: "books", rarity: "standard", quest: true, dailyCap: 10, dwellSec: 20 },
  { key: "glossary", number: 15, section: "LEARNING", title: "Словарь", titleEn: "Glossary",
    description: "Открывай термины в словаре", descriptionEn: "Look up terms in the glossary",
    tiers: [t(20, 10), t(100, 30)], icon: "magnifying-glass-tilted-left", rarity: "standard", quest: true, dailyCap: 40, dwellSec: 5 },
  { key: "mix-player", number: 16, section: "LEARNING", title: "Микс-игрок", titleEn: "Mixed games player",
    description: "Пройди квизы по трём разным играм", descriptionEn: "Pass quizzes on three different games",
    tiers: [t(3, 80)], icon: "joker", rarity: "standard", soon: true },
  // Сообщество
  { key: "first-word", number: 17, section: "COMMUNITY", title: "Первое слово", titleEn: "First word",
    description: "Оставь первый комментарий", descriptionEn: "Post your first comment",
    tiers: [t(1, 10)], icon: "speech-balloon", rarity: "standard" },
  { key: "soul", number: 18, section: "COMMUNITY", title: "Душа компании", titleEn: "Life of the party",
    description: "Собирай лайки под комментариями от разных людей", descriptionEn: "Get likes on your comments from different people",
    tiers: [t(10, 20), t(100, 80), t(1000, 240)], icon: "red-heart", rarity: "standard" },
  { key: "recruiter", number: 19, section: "COMMUNITY", title: "Рекрутер", titleEn: "Recruiter",
    description: "Зови друзей по ссылке: друг засчитается после 3 бонусов дня", descriptionEn: "Invite friends with your link — each counts after 3 daily bonuses",
    tiers: [t(1, 40), t(5, 160), t(20, 500)], icon: "handshake", rarity: "standard" },
  { key: "fan", number: 20, section: "COMMUNITY", title: "Фанат", titleEn: "Fan",
    description: "Подпишись на 10 игроков", descriptionEn: "Follow 10 players",
    tiers: [t(10, 20)], icon: "star-struck", rarity: "standard" },
  { key: "insider", number: 21, section: "COMMUNITY", title: "Свой человек", titleEn: "Insider",
    description: "Заполни профиль: аватар, ник и Telegram", descriptionEn: "Complete your profile: avatar, nickname and Telegram",
    tiers: [t(3, 30)], icon: "smiling-face-with-sunglasses", rarity: "standard" },
  { key: "bughunter", number: 22, section: "COMMUNITY", title: "Багхантер", titleEn: "Bug hunter",
    description: "Сообщи о проблеме — засчитаем, когда исправим", descriptionEn: "Report a problem — it counts once we fix it",
    tiers: [t(1, 60), t(5, 200)], icon: "bug", rarity: "standard" },
  // Сайт и серии
  { key: "reader", number: 23, section: "SITE", title: "Читатель", titleEn: "Reader",
    description: "Дочитывай новости до конца", descriptionEn: "Read news stories to the end",
    tiers: [t(20, 10), t(100, 20), t(500, 40)], icon: "newspaper", rarity: "standard", quest: true, dailyCap: 30, dwellSec: 15 },
  { key: "viewer", number: 24, section: "SITE", title: "Зритель", titleEn: "Viewer",
    description: "Смотри стримы на сайте", descriptionEn: "Watch streams on the site",
    tiers: [t(5, 10), t(25, 30)], icon: "television", rarity: "standard", quest: true, dailyCap: 6, dwellSec: 120 },
  { key: "fan-live", number: 25, section: "SITE", title: "Болельщик", titleEn: "Railbird",
    description: "Следи за серией онлайн три дня подряд", descriptionEn: "Follow a series live three days in a row",
    tiers: [t(1, 20)], icon: "popcorn", rarity: "standard", quest: true, dailyCap: 3, dwellSec: 60 },
  // Особые
  { key: "first-1000", number: 26, section: "SPECIAL", title: "Первые 1000", titleEn: "First 1000",
    description: "Только для первой тысячи участников — позже не получить", descriptionEn: "Only for the first 1,000 members — can't be earned later",
    tiers: [t(1, 60)], icon: "sparkles", rarity: "special" },
  { key: "run-good", number: 27, section: "SPECIAL", title: "Ран гуд", titleEn: "Run good",
    description: "Угадай исход, на который поставили меньше 5% пула", descriptionEn: "Win on an outcome that had under 5% of the pool",
    tiers: [t(1, 200)], icon: "four-leaf-clover", rarity: "special", secret: true },
];

const BY_KEY = new Map(ACHIEVEMENTS.map((a) => [a.key, a]));
export const achievementByKey = (key: string): Achievement | undefined => BY_KEY.get(key);
export const maxTier = (a: Pick<Achievement, "tiers">): number => a.tiers.length;
/** Earnable now (everything but «скоро»): the page's «Получено N из M» and the points total. */
export const COUNTED: readonly Achievement[] = ACHIEVEMENTS.filter((a) => !a.soon);
/** Opt-in quests, catalog order. */
export const QUEST_KEYS: readonly string[] = ACHIEVEMENTS.filter((a) => a.quest).map((a) => a.key);
export const TOTAL_POINTS = COUNTED.reduce((s, a) => s + a.tiers.reduce((n, x) => n + x.points, 0), 0);
