// api/src/lib/shop/catalog.ts — everything the points shop sells. Code, not a table: prices change with a deploy.
// Design: Doop «§ 8 Очки» — shop arHZBVq5K_, cosmetics vSeHaMmtJP (numbers 1–34 there = order here).

export type ShopCategory = "TOURNEY" | "MERCH" | "PROFILE";
export type CosmeticSlot = "FRAME" | "NICK" | "BADGE";

export interface ShopItem {
  id: string;
  category: ShopCategory;
  title: string;
  titleEn: string;
  /** Points. */
  price: number;
  /** TOURNEY: dollar value of the ticket/backing. */
  usd?: number;
  /** Prizes: how many can be ordered per MSK month (all users together). */
  monthlyStock?: number;
  /** Shown but not buyable yet (merch before it is produced). */
  soon?: boolean;
  /** PROFILE: which equip slot it goes to. */
  slot?: CosmeticSlot;
  /** BADGE: position in the «Океан» ladder (1 = first). */
  rank?: number;
}

const ticket = (usd: number, price: number, monthlyStock: number): ShopItem => ({
  id: `ticket-${usd}`, category: "TOURNEY", title: `Билет или бэкинг $${usd}`, titleEn: `Ticket or backing $${usd}`, price, usd, monthlyStock,
});
const merch = (id: string, title: string, titleEn: string, price: number): ShopItem => ({
  id: `merch-${id}`, category: "MERCH", title, titleEn, price, monthlyStock: 0, soon: true,
});
const cos = (slot: CosmeticSlot, id: string, title: string, titleEn: string, price: number, rank?: number): ShopItem => ({
  id, category: "PROFILE", slot, title, titleEn, price, ...(rank ? { rank } : {}),
});

export const CATALOG: readonly ShopItem[] = [
  ticket(5, 1500, 40), ticket(10, 3000, 15), ticket(25, 7500, 4), ticket(50, 15000, 1),
  merch("tshirt", "Футболка PokerLife", "PokerLife T-shirt", 18000),
  merch("cap", "Кепка PokerLife", "PokerLife cap", 18000),
  merch("hoodie", "Худи PokerLife", "PokerLife hoodie", 60000),
  // frames 1–16
  cos("FRAME", "frame-felt", "Сукно", "Felt", 300),
  cos("FRAME", "frame-bronze", "Бронза · I", "Bronze · I", 500),
  cos("FRAME", "frame-silver", "Серебро · II", "Silver · II", 1000),
  cos("FRAME", "frame-gold", "Золото · III", "Gold · III", 2000),
  cos("FRAME", "frame-champion", "Чемпион · IV", "Champion · IV", 4000),
  cos("FRAME", "frame-neon", "Неон-контур", "Neon outline", 400),
  cos("FRAME", "frame-chip", "Кромка фишки", "Chip edge", 600),
  cos("FRAME", "frame-chip-color", "Кромка фишки · цвет", "Chip edge · colour", 800),
  cos("FRAME", "frame-hex", "Гекс", "Hex", 800),
  cos("FRAME", "frame-hex-gold", "Гекс · золото", "Hex · gold", 1500),
  cos("FRAME", "frame-hud", "HUD-прицел", "HUD sight", 800),
  cos("FRAME", "frame-scan", "Скан", "Scan", 1000),
  cos("FRAME", "frame-spade", "Масть · пики", "Suit · spades", 500),
  cos("FRAME", "frame-heart", "Масть · червы", "Suit · hearts", 500),
  cos("FRAME", "frame-club", "Масть · трефы", "Suit · clubs", 500),
  cos("FRAME", "frame-diamond", "Масть · бубны", "Suit · diamonds", 500),
  // nick styles 17–24
  cos("NICK", "nick-pink", "Розовый неон", "Pink neon", 400),
  cos("NICK", "nick-amber", "Янтарь", "Amber", 400),
  cos("NICK", "nick-mint", "Мята", "Mint", 400),
  cos("NICK", "nick-ice", "Лёд", "Ice", 400),
  cos("NICK", "nick-sunset", "Градиент «Закат»", "Sunset gradient", 1000),
  cos("NICK", "nick-felt", "Градиент «Сукно»", "Felt gradient", 1000),
  cos("NICK", "nick-gold", "Золотой блеск", "Gold shine", 1500),
  cos("NICK", "nick-caps", "Капс-шрифт", "Caps", 500),
  // «Океан» badges 25–34, bought in order
  cos("BADGE", "ocean-shrimp", "Креветка", "Shrimp", 300, 1),
  cos("BADGE", "ocean-fish", "Рыбка", "Fish", 600, 2),
  cos("BADGE", "ocean-crab", "Краб", "Crab", 1000, 3),
  cos("BADGE", "ocean-starfish", "Морская звезда", "Starfish", 1500, 4),
  cos("BADGE", "ocean-jellyfish", "Медуза", "Jellyfish", 2500, 5),
  cos("BADGE", "ocean-turtle", "Черепаха", "Turtle", 4000, 6),
  cos("BADGE", "ocean-octopus", "Осьминог", "Octopus", 6000, 7),
  cos("BADGE", "ocean-dolphin", "Дельфин", "Dolphin", 10000, 8),
  cos("BADGE", "ocean-whale", "Кит", "Whale", 15000, 9),
  cos("BADGE", "ocean-shark", "Акула", "Shark", 25000, 10),
];

const BY_ID = new Map(CATALOG.map((i) => [i.id, i]));
export const itemById = (id: string): ShopItem | undefined => BY_ID.get(id);
export const isPrize = (i: ShopItem): boolean => i.category === "TOURNEY" || i.category === "MERCH";
export const OCEAN: readonly ShopItem[] = CATALOG.filter((i) => i.slot === "BADGE").sort((a, b) => a.rank! - b.rank!);
