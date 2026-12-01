/**
 * Dev seed — fills the DB with demo data so the frontend is never empty.
 *
 * Idempotent: every record is upserted by a stable key (slug / channelId),
 * so it is safe to run any number of times:  npm run seed
 * Full wipe + migrate + seed:                npm run db:reset
 *
 * All seed records use the "seed-" slug prefix so they're easy to spot.
 * Dates are relative to "now", so upcoming events always stay upcoming.
 */
import "dotenv/config";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  PrismaClient,
  EventStatus,
  PostCategory,
  Platform,
} from "../src/generated/prisma/client";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (d: number) => new Date(Date.now() + d * DAY);
const img = (seed: string, w = 1200, h = 800) => `https://picsum.photos/seed/${seed}/${w}/${h}`;

// ─── Players ─────────────────────────────────────────────────────────────────

const players = [
  {
    slug: "seed-ivan-volkov", nameEn: "Ivan Volkov", nameRu: "Иван Волков",
    country: "Russia", flagEmoji: "🇷🇺", tgChannel: "seed_volkov", twitchChannel: "seed_volkov",
    bio: "High-stakes MTT regular, two-time EPT final tablist.",
    bioRu: "Регуляр хайстейкс МТТ, дважды финалист EPT.",
    totalLive: 4_850_000, totalOnline: 7_200_000, bestCash: 1_250_000,
    city: "Moscow", titles: 2,
  },
  {
    slug: "seed-anna-sokolova", nameEn: "Anna Sokolova", nameRu: "Анна Соколова",
    country: "Russia", flagEmoji: "🇷🇺", tgChannel: "seed_sokolova",
    bio: "Coach and streamer, specialises in ICM and final-table play.",
    bioRu: "Тренер и стример, специализируется на ICM и игре за финальным столом.",
    totalLive: 2_100_000, totalOnline: 3_400_000, bestCash: 640_000,
    city: "Saint Petersburg", titles: 1,
  },
  {
    slug: "seed-dmitry-orlov", nameEn: "Dmitry Orlov", nameRu: "Дмитрий Орлов",
    country: "Kazakhstan", flagEmoji: "🇰🇿", tgChannel: "seed_orlov", twitchChannel: "seed_orlov",
    bio: "Former cash-game grinder turned live tournament pro.",
    bioRu: "Бывший кэш-гриндер, сейчас профессионал живых турниров.",
    totalLive: 3_300_000, totalOnline: 1_900_000, bestCash: 910_000,
  },
  {
    slug: "seed-maria-kuznetsova", nameEn: "Maria Kuznetsova", nameRu: "Мария Кузнецова",
    country: "Georgia", flagEmoji: "🇬🇪",
    bio: "WSOP bracelet winner and poker content creator.",
    bioRu: "Обладательница браслета WSOP, автор покерного контента.",
    totalLive: 1_750_000, totalOnline: 800_000, bestCash: 520_000,
  },
  {
    slug: "seed-alexey-morozov", nameEn: "Alexey Morozov", nameRu: "Алексей Морозов",
    country: "Belarus", flagEmoji: "🇧🇾", tgChannel: "seed_morozov",
    bio: "Online crusher, SCOOP and WCOOP champion.",
    bioRu: "Онлайн-кракен, чемпион SCOOP и WCOOP.",
    totalLive: 650_000, totalOnline: 9_100_000, bestCash: 1_480_000,
  },
  {
    slug: "seed-sergey-lebedev", nameEn: "Sergey Lebedev", nameRu: "Сергей Лебедев",
    country: "Cyprus", flagEmoji: "🇨🇾",
    bio: "Triton regular, plays the biggest buy-ins in the world.",
    bioRu: "Регуляр Triton, играет самые дорогие турниры в мире.",
    totalLive: 12_400_000, totalOnline: 2_200_000, bestCash: 3_600_000,
    city: "Limassol", titles: 5,
  },
  {
    slug: "seed-olga-petrova", nameEn: "Olga Petrova", nameRu: "Ольга Петрова",
    country: "Armenia", flagEmoji: "🇦🇲", twitchChannel: "seed_petrova",
    bio: "Rising star of the live circuit.",
    bioRu: "Восходящая звезда живого покера.",
    totalLive: 420_000, totalOnline: 610_000, bestCash: 185_000,
  },
  {
    slug: "seed-nikita-smirnov", nameEn: "Nikita Smirnov", nameRu: "Никита Смирнов",
    country: "Serbia", flagEmoji: "🇷🇸",
    bio: "PLO specialist and mixed-games enthusiast.",
    bioRu: "Специалист по PLO и любитель микс-игр.",
    totalLive: 980_000, totalOnline: 1_350_000, bestCash: 310_000,
  },
];

// ─── Festivals & events ──────────────────────────────────────────────────────

const festivals = [
  {
    slug: "seed-ept-prague", nameEn: "EPT Prague", nameRu: "EPT Прага", series: "EPT",
    location: "Prague", country: "Czech Republic",
    startDate: daysFromNow(12), endDate: daysFromNow(23), status: EventStatus.UPCOMING,
    coverUrl: img("seed-ept-prague"), guarantee: 5_000_000, guaranteeCurrency: "EUR",
    events: [
      { slug: "seed-ept-prague-main", nameEn: "EPT Prague Main Event", nameRu: "EPT Прага — Главное событие", buyIn: 5300, currency: "EUR", start: 16, end: 23 },
      { slug: "seed-ept-prague-hr", nameEn: "EPT Prague High Roller", nameRu: "EPT Прага — Хай-роллер", buyIn: 10300, currency: "EUR", start: 13, end: 15 },
    ],
  },
  {
    slug: "seed-triton-cyprus", nameEn: "Triton Series Cyprus", nameRu: "Triton Кипр", series: "Triton",
    location: "Limassol", country: "Cyprus",
    startDate: daysFromNow(-2), endDate: daysFromNow(9), status: EventStatus.ONGOING,
    coverUrl: img("seed-triton-cyprus"), playersLeft: 6,
    events: [
      { slug: "seed-triton-cyprus-main", nameEn: "Triton $100K Main Event", nameRu: "Triton $100K Главное событие", buyIn: 100_000, currency: "USD", start: 3, end: 6 },
      { slug: "seed-triton-cyprus-25k", nameEn: "Triton $25K NLH", nameRu: "Triton $25K NLH", buyIn: 25_000, currency: "USD", start: -2, end: 0, prizePool: 3_250_000, entries: 130 },
    ],
  },
  {
    slug: "seed-wsop-paradise", nameEn: "WSOP Paradise", nameRu: "WSOP Парадайз", series: "WSOP",
    location: "Nassau", country: "Bahamas",
    startDate: daysFromNow(-60), endDate: daysFromNow(-48), status: EventStatus.FINISHED,
    events: [
      { slug: "seed-wsop-paradise-main", nameEn: "WSOP Paradise Main Event", nameRu: "WSOP Парадайз — Главное событие", buyIn: 25_000, currency: "USD", start: -55, end: -48, prizePool: 50_000_000, entries: 2_000 },
      { slug: "seed-wsop-paradise-sr", nameEn: "WSOP Paradise Super Main", nameRu: "WSOP Парадайз — Супер Мейн", buyIn: 50_000, currency: "USD", start: -60, end: -57, prizePool: 12_400_000 },
    ],
  },
];

// Standalone events (no festival)
const standaloneEvents = [
  { slug: "seed-pokerlife-cup", nameEn: "PokerLife Cup", nameRu: "Кубок PokerLife", series: "PokerLife", location: "Sochi", country: "Russia", buyIn: 1100, currency: "USD", start: 30, end: 34, status: EventStatus.UPCOMING },
  { slug: "seed-red-dragon-macau", nameEn: "Red Dragon Main Event", nameRu: "Red Dragon — Главное событие", series: "APT", location: "Macau", country: "China", buyIn: 3000, currency: "USD", start: -30, end: -25, prizePool: 4_100_000, status: EventStatus.FINISHED },
];

// results: [playerSlug, eventSlug, position, prize]
const results: [string, string, number, number][] = [
  ["seed-sergey-lebedev", "seed-wsop-paradise-main", 1, 3_600_000],
  ["seed-ivan-volkov", "seed-wsop-paradise-main", 4, 1_250_000],
  ["seed-dmitry-orlov", "seed-wsop-paradise-main", 9, 410_000],
  ["seed-alexey-morozov", "seed-wsop-paradise-sr", 2, 1_480_000],
  ["seed-sergey-lebedev", "seed-wsop-paradise-sr", 5, 620_000],
  ["seed-anna-sokolova", "seed-red-dragon-macau", 1, 640_000],
  ["seed-maria-kuznetsova", "seed-red-dragon-macau", 3, 290_000],
  ["seed-olga-petrova", "seed-red-dragon-macau", 6, 98_000],
  ["seed-nikita-smirnov", "seed-triton-cyprus-25k", 2, 310_000],
  ["seed-ivan-volkov", "seed-triton-cyprus-25k", 7, 145_000],
  ["seed-dmitry-orlov", "seed-red-dragon-macau", 2, 455_000],
];

// ─── Media sources ───────────────────────────────────────────────────────────

const mediaSources = [
  { slug: "seed-poker-news", name: "Poker News RU", tgChannel: "seed_poker_news", description: "Главные покерные новости дня" },
  { slug: "seed-poker-school", name: "Школа покера", tgChannel: "seed_poker_school", description: "Разборы рук и обучение" },
];

// ─── Posts ───────────────────────────────────────────────────────────────────

type SeedPost = {
  slug: string; category: PostCategory; text: string; images?: number;
  player?: string; media?: string; hoursAgo: number;
};

const posts: SeedPost[] = [
  { slug: "seed-post-1", category: PostCategory.HIGHLIGHTS, player: "seed-sergey-lebedev", hoursAgo: 2, images: 3,
    text: "**Победа на WSOP Paradise!** 🏆\n\nТри дня борьбы, финальный хедз-ап длиной почти в 4 часа — и браслет мой. Спасибо всем, кто болел!" },
  { slug: "seed-post-2", category: PostCategory.ANALYSIS, media: "seed-poker-school", hoursAgo: 5,
    text: "## Разбор руки: блеф на ривере\n\nБаттон открывает 2.2bb, мы защищаем BB с **K♠T♠**. Флоп `Q♠7♦3♠`...\n\n- Почему чек-колл лучше чек-рейза\n- Какие ривера отличны для блефа\n- Сколько комбинаций у оппонента" },
  { slug: "seed-post-3", category: PostCategory.EVENTS, media: "seed-poker-news", hoursAgo: 8, images: 1,
    text: "Объявлено расписание **EPT Прага**. Главное событие стартует через две недели, бай-ин €5,300. Ожидается рекордное поле." },
  { slug: "seed-post-4", category: PostCategory.LIFE, player: "seed-anna-sokolova", hoursAgo: 14, images: 2,
    text: "Пара дней отдыха между сериями. Море, книги, никаких покерных солверов 🌊" },
  { slug: "seed-post-5", category: PostCategory.OFFLINE, player: "seed-ivan-volkov", hoursAgo: 20, images: 1,
    text: "День 2 Triton $25K — стек 1.2M, средний 800K. Идём дальше 💪" },
  { slug: "seed-post-6", category: PostCategory.EDUCATION, player: "seed-anna-sokolova", hoursAgo: 30,
    text: "### 5 ошибок за финальным столом\n\n1. Игнорировать ICM\n2. Слишком широкие коллы олл-инов\n3. Не давить коротким стеком на средних\n4. Тильт после бэд-бита\n5. Забывать о выплатах при пуш/фолде" },
  { slug: "seed-post-7", category: PostCategory.HIGHLIGHTS, player: "seed-alexey-morozov", hoursAgo: 40, images: 1,
    text: "Второе место в Super Main — $1.48M. Немного обидно, но результат отличный!" },
  { slug: "seed-post-8", category: PostCategory.EVENTS, media: "seed-poker-news", hoursAgo: 52,
    text: "Кубок PokerLife пройдёт в Сочи в конце месяца. Бай-ин $1,100, гарантия $500K. Регистрация уже открыта." },
  { slug: "seed-post-9", category: PostCategory.LIFE, player: "seed-dmitry-orlov", hoursAgo: 70, images: 4,
    text: "Макао встретил жарой и огнями. Готовимся к Red Dragon 🐉" },
  { slug: "seed-post-10", category: PostCategory.ANALYSIS, player: "seed-nikita-smirnov", hoursAgo: 90,
    text: "PLO-заметка: почему **двойномастные** руки с разрывом часто переоценивают. Эквити против диапазона 3-бета ниже, чем кажется." },
  { slug: "seed-post-11", category: PostCategory.OFFLINE, player: "seed-maria-kuznetsova", hoursAgo: 110, images: 2,
    text: "Третье место на Red Dragon. Спасибо Макао, вернусь за реваншем!" },
  { slug: "seed-post-12", category: PostCategory.EDUCATION, media: "seed-poker-school", hoursAgo: 130,
    text: "Новый урок: размеры ставок на сухих бордах. Почему 33% пота — почти всегда лучший выбор на `A72r`." },
];

// ─── Streams ─────────────────────────────────────────────────────────────────

const streams = [
  { channelId: "seed_volkov", channelName: "Ivan Volkov", player: "seed-ivan-volkov", isLive: true, viewerCount: 1840, title: "Triton $25K — финальный день, ловим ап!" },
  { channelId: "seed_orlov", channelName: "Dmitry Orlov", player: "seed-dmitry-orlov", isLive: true, viewerCount: 620, title: "Гриндим SCOOP, общаемся" },
  { channelId: "seed_petrova", channelName: "Olga Petrova", player: "seed-olga-petrova", isLive: false, viewerCount: null, title: "Разбор рук с подписчиками" },
];

// ─── Stories (Telegram video notes) ─────────────────────────────────────────
// [tgChannel, playerSlug | null, messageId, hoursAgo, durationSec]
// Several per player per day so the rail shows day-groups with segmented rings.
const STORY_VIDEO = "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";
const stories: [string, string | null, string, number, number][] = [
  ["seed_volkov", "seed-ivan-volkov", "v1", 0.5, 18],
  ["seed_volkov", "seed-ivan-volkov", "v2", 1, 24],
  ["seed_volkov", "seed-ivan-volkov", "v3", 2, 12],
  ["seed_volkov", "seed-ivan-volkov", "v4", 3, 31],
  ["seed_volkov", "seed-ivan-volkov", "v5", 4, 9],
  ["seed_volkov", "seed-ivan-volkov", "v6", 27, 20],
  ["seed_volkov", "seed-ivan-volkov", "v7", 28, 15],
  ["seed_volkov", "seed-ivan-volkov", "v8", 29, 22],
  ["seed_sokolova", "seed-anna-sokolova", "s1", 1.5, 40],
  ["seed_sokolova", "seed-anna-sokolova", "s2", 2.5, 17],
  ["seed_orlov", "seed-dmitry-orlov", "o1", 5, 26],
  ["seed_morozov", "seed-alexey-morozov", "m1", 30, 33],
  ["seed_morozov", "seed-alexey-morozov", "m2", 31, 12],
  ["pokerlife_news", null, "n1", 50, 19],
];

// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  console.log("🌱 Seeding database...");

  // Players
  const playerIds = new Map<string, string>();
  for (const p of players) {
    const row = await prisma.player.upsert({ where: { slug: p.slug }, create: p, update: p });
    playerIds.set(p.slug, row.id);
  }
  console.log(`  players:   ${players.length}`);

  // Festivals + events
  const eventIds = new Map<string, string>();
  let eventCount = 0;
  for (const { events, ...f } of festivals) {
    const fest = await prisma.festival.upsert({ where: { slug: f.slug }, create: f, update: f });
    for (const e of events) {
      const startDate = daysFromNow(e.start);
      const endDate = daysFromNow(e.end);
      const status = e.end < 0 ? EventStatus.FINISHED : e.start <= 0 ? EventStatus.ONGOING : EventStatus.UPCOMING;
      const data = {
        slug: e.slug, nameEn: e.nameEn, nameRu: e.nameRu, series: f.series,
        location: f.location, country: f.country, startDate, endDate,
        buyIn: e.buyIn, currency: e.currency, prizePool: e.prizePool ?? null,
        entries: "entries" in e ? e.entries : null,
        status, festivalId: fest.id,
      };
      const row = await prisma.event.upsert({ where: { slug: e.slug }, create: data, update: data });
      eventIds.set(e.slug, row.id);
      eventCount++;
    }
  }
  for (const { start, end, ...e } of standaloneEvents) {
    const data = { ...e, startDate: daysFromNow(start), endDate: daysFromNow(end), prizePool: e.prizePool ?? null };
    const row = await prisma.event.upsert({ where: { slug: e.slug }, create: data, update: data });
    eventIds.set(e.slug, row.id);
    eventCount++;
  }
  console.log(`  festivals: ${festivals.length}, events: ${eventCount}`);

  // Results — replace all results of seed players
  await prisma.playerResult.deleteMany({ where: { playerId: { in: [...playerIds.values()] } } });
  const allEvents = [...festivals.flatMap((f) => f.events.map((e) => ({ ...e, series: f.series, country: f.country }))), ...standaloneEvents];
  await prisma.playerResult.createMany({
    data: results.map(([playerSlug, eventSlug, position, prize]) => {
      const ev = allEvents.find((e) => e.slug === eventSlug)!;
      return {
        playerId: playerIds.get(playerSlug)!,
        eventId: eventIds.get(eventSlug)!,
        position, prize, currency: ev.currency,
        date: daysFromNow(ev.end),
        country: ev.country,
        tournamentName: ev.nameEn,
        seriesName: ev.series,
      };
    }),
  });
  console.log(`  results:   ${results.length}`);

  // Media sources
  const mediaIds = new Map<string, string>();
  for (const m of mediaSources) {
    const row = await prisma.mediaSource.upsert({ where: { slug: m.slug }, create: m, update: m });
    mediaIds.set(m.slug, row.id);
  }
  console.log(`  media:     ${mediaSources.length}`);

  // Posts
  for (const p of posts) {
    const data = {
      slug: p.slug,
      category: p.category,
      text: p.text,
      mediaUrls: Array.from({ length: p.images ?? 0 }, (_, i) => img(`${p.slug}-${i}`)),
      playerId: p.player ? playerIds.get(p.player)! : null,
      mediaSourceId: p.media ? mediaIds.get(p.media)! : null,
      published: true,
      createdAt: new Date(Date.now() - p.hoursAgo * 60 * 60 * 1000),
    };
    await prisma.post.upsert({ where: { slug: p.slug }, create: data, update: data });
  }
  console.log(`  posts:     ${posts.length}`);

  // Streams
  for (const s of streams) {
    const data = {
      slug: `twitch-${s.channelId.toLowerCase()}`,
      platform: Platform.TWITCH,
      channelId: s.channelId,
      channelName: s.channelName,
      playerId: playerIds.get(s.player)!,
      isLive: s.isLive,
      viewerCount: s.viewerCount,
      title: s.title,
      lastChecked: new Date(),
    };
    await prisma.stream.upsert({
      where: { channelId_platform: { channelId: s.channelId, platform: Platform.TWITCH } },
      create: data,
      update: data,
    });
  }
  console.log(`  streams:   ${streams.length}`);

  // Stories — dates are relative to now, so groups stay "today" / "yesterday"
  for (const [channel, playerSlug, messageId, hoursAgo, duration] of stories) {
    const data = {
      tgChannelUsername: channel,
      tgMessageId: `seed-${messageId}`,
      playerId: playerSlug ? playerIds.get(playerSlug)! : null,
      s3Url: STORY_VIDEO,
      duration,
      date: new Date(Date.now() - hoursAgo * 60 * 60 * 1000),
    };
    await prisma.story.upsert({
      where: { tgChannelUsername_tgMessageId: { tgChannelUsername: channel, tgMessageId: data.tgMessageId } },
      create: data,
      update: data,
    });
  }
  console.log(`  stories:   ${stories.length}`);

  console.log("✅ Done");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
