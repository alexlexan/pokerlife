// web/src/content/learn/types.ts — «Обучение» content model. RU and EN modules of one page must have the SAME
// structure (section ids, block kinds, cards, numbers): only strings differ. content.test.ts enforces it.
export type CardCode = string; // "Ah", "Td", "2c"; "xx" = face-down card
export type CardState = "normal" | "dim" | "win";
export type CardSpec = CardCode | { c: CardCode; state: CardState };

/** Inline text: **bold**, [label](/learn/omaha) links, {Ah} = inline CardChip. */
export type Rich = string;

export type Level = "beginner" | "intermediate" | "advanced";

export interface Seat {
  pos: 1 | 2 | 3 | 4 | 5 | 6;
  name: string;
  stack?: string;
  bet?: string;
  marker?: "D" | "SB" | "BB";
  state?: "normal" | "active" | "folded" | "winner";
  cards: CardSpec[];
}

export type Block =
  | { t: "p"; text: Rich }
  | { t: "h3"; text: string }
  | { t: "list"; ordered?: boolean; items: Rich[] }
  | { t: "cards"; cards: CardSpec[]; caption?: Rich; size?: "sm" | "md" }
  | { t: "table"; head: string[]; rows: Rich[][]; caption?: Rich }
  | { t: "pokerTable"; street?: string; pot?: string; board: CardSpec[]; /** A second board (double-board games), shown under the first. */ board2?: CardSpec[]; seats: Seat[]; caption?: Rich }
  | { t: "callout"; tone: "tip" | "warn" | "note"; title?: string; text: Rich }
  /** Cells; `value` is a big accent number, `cards` a row of CardChips between title and text (starting hands). */
  /** `cols` — columns from md for long grids of small cells (OFC royalties: 9 → 9, 13 → 7); phones get 3–4. */
  | { t: "grid"; items: { title?: string; text: Rich; value?: string; cards?: CardSpec[] }[]; cols?: 5 | 7 | 9 }
  | { t: "steps"; items: { title: string; text: Rich }[] }
  /** Hand rankings: full HandRankRows, or `compact` — a two-column cheat sheet with CardChips (hold'em page). */
  | { t: "handRanks"; compact?: boolean; rows: { name: string; cards: CardSpec[]; text: Rich; odds?: string }[] }
  /** Two hands side by side over one board (kicker, split): `sep` is "vs" or "=". */
  | { t: "versus"; sep: string; sides: [VersusSide, VersusSide]; board: CardSpec[]; caption?: Rich }
  /** The quiz banner; `text` replaces the default line; `href` — its game's quiz (`/learn/quiz/omaha`), else the hub. */
  | { t: "quizBanner"; title?: string; text?: string; href?: string }
  /** Quotes from streams (glossary term page): italic blockquotes with an accent bar. */
  | { t: "quotes"; items: Rich[] }
  /** Tool card (ToolCard): `text` is plain text (the card is a link); `href` is a preset (`/learn/tools/ranges?stack=100&sit=open&hero=UTG`), otherwise TOOL_PATH. */
  | { t: "tool"; tool: "equity" | "icm" | "ranges"; text: string; href?: string }
  /** Open-raises by position. `pct` is never written by hand: the strategy loader sets it from charts.json. */
  | { t: "openTable"; stack: 100 | 40 | 25 | 15; rows: { hero: "UTG" | "UTG1" | "LJ" | "HJ" | "CO" | "BTN"; note: Rich; pct?: number }[] };

export interface VersusSide {
  cards: CardSpec[];
  title: string;
  note: string;
  win?: boolean;
}

export interface Section {
  id: string;
  title: string;
  /** Shorter label in «На странице» when the h2 is long. */
  toc?: string;
  /** A pill before the title («Круг 1»): the section heading renders as a street h3 (hold'em streets). */
  badge?: string;
  blocks: Block[];
}

/** Felt colour of a GameTile (same values as the component's GameTileTone). */
export type TileTone = "green" | "blue" | "red" | "violet" | "brown";

/** How a page shows as a GameTile on the hub and under «Читайте также». */
export interface PageTile {
  /** Tile name when it differs from the h1 (e.g. «OFC (ананас)»); defaults to `title`. */
  name?: string;
  text: string;
  tone: TileTone;
  cards: CardSpec[];
  /** Short code on the coloured square of the mobile hub list («NL», «PLO»). */
  abbr?: string;
}

export interface LearnPage {
  slug: string;
  /** Short name: breadcrumb, tiles. */
  title: string;
  /** The h1 when it is longer than `title` («Техасский холдем: правила для новичков»). */
  h1?: string;
  /** Second-language name under the h1 (RU page: English name). */
  subtitle?: string;
  level: Level;
  minutes: number;
  /** What to read first («Нужно знать холдем и Омаху»): a line in the sidebar read card. */
  prereq?: string;
  lead: Rich;
  sections: Section[];
  faq: { q: string; a: Rich }[];
  related: string[]; // learn slugs
  /** ISO date shown in the sidebar read card («Обновлено 11 дек 2026»); without it the card shows the level. */
  updated?: string;
  tile?: PageTile;
  seo: { title: string; description: string };
}

/** A small pill in a hub rule card («SB 50», «Олл-ин»): `note` is the muted part, `tone` accent or plain text. */
export interface HubPill {
  label: string;
  note?: string;
  tone?: "accent" | "plain";
  href?: string;
}

/** Texts of the hub (/learn), frame XrvYXOgsJD. Game tiles come from the pages (registry), not from here. */
export interface LearnHub {
  title: string;
  lead: Rich;
  cta: { label: string; href: string }[];
  stats: { value: string; label: string }[];
  /** The hero table. */
  table: { street?: string; pot?: string; board: CardSpec[]; seats: Seat[] };
  start: { title: string; items: { title: string; text: Rich; href: string }[] };
  games: { title: string };
  rules: { title: string; note: string; items: { title: string; text: Rich; pills?: HubPill[] }[] };
  ranks: { title: string; all: string; rows: { name: string; text: string; cards: CardSpec[] }[] };
  glossary: { title: string; all: string; lead: string; terms: string[]; featured: { term: string; text: Rich } };
  quiz: { title: string; text: string; cta: string; cards: CardSpec[] };
  seo: { title: string; description: string };
}

export type GlossaryCategory = "actions" | "table" | "hands" | "games" | "tournaments" | "slang";

export interface GlossaryTerm {
  slug: string; // "gutshot"
  en: string; // headword, e.g. "Gutshot"
  ru: string; // Russian name, small
  cat: GlossaryCategory;
  def: { ru: Rich; en: Rich };
  also?: string[]; // synonyms (searchable)
  see?: string[]; // term slugs
  rules?: string[]; // learn page slugs
  /** `caption` is the whole example line; it may hold the cards inline ({Ks}{Qs} на {9s}…) — then the view shows
   *  only the caption. `cards` lists every card of the example in order (duplicate check). */
  example?: { cards: CardSpec[]; caption: { ru: Rich; en: Rich } };
  /** Highlighted card on the index (frame: Ante, Gutshot, Kicker). */
  hot?: boolean;
  /** Rich term page (Gutshot): sections per locale; absent → generic term page. */
  page?: {
    /** Russian names under the h1 when longer than `ru` («гатшот, дро на стрит с дыркой»). */
    names?: string;
    lead: { ru: Rich; en: Rich };
    ru: Section[];
    en: Section[];
    faq: { ru: LearnPage["faq"]; en: LearnPage["faq"] };
    /** «Связанные термины» when it differs from `see`. */
    see?: string[];
    /** «Где почитать»: learn pages with a one-line pitch. */
    reads?: { slug: string; title: { ru: string; en: string }; text: { ru: string; en: string } }[];
  };
}
