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
  | { t: "cards"; cards: CardSpec[]; caption?: Rich; size?: "sm" | "md" | "lg" }
  | { t: "table"; head: string[]; rows: Rich[][]; caption?: Rich }
  | { t: "pokerTable"; street?: string; pot?: string; board: CardSpec[]; seats: Seat[]; caption?: Rich }
  | { t: "callout"; tone: "tip" | "warn" | "note"; title?: string; text: Rich }
  | { t: "grid"; items: { title: string; text: Rich; value?: string }[] }
  | { t: "steps"; items: { title: string; text: Rich }[] }
  | { t: "handRanks"; rows: { name: string; cards: CardSpec[]; text: Rich; odds?: string }[] }
  | { t: "quizBanner" };

export interface Section { id: string; title: string; blocks: Block[] }

/** Felt colour of a GameTile (same values as the component's GameTileTone). */
export type TileTone = "green" | "blue" | "red" | "violet";

/** How a page shows as a GameTile on the hub and under «Читайте также». */
export interface PageTile {
  /** Tile name when it differs from the h1 (e.g. «OFC (ананас)»); defaults to `title`. */
  name?: string;
  text: string;
  tone: TileTone;
  cards: CardSpec[];
}

export interface LearnPage {
  slug: string;
  title: string;
  /** Second-language name under the h1 (RU page: English name). */
  subtitle?: string;
  level: Level;
  minutes: number;
  lead: Rich;
  heroCards?: CardSpec[];
  sections: Section[];
  faq: { q: string; a: Rich }[];
  related: string[]; // learn slugs
  tile?: PageTile;
  seo: { title: string; description: string };
}

/** Texts of the hub (/learn). Task 10 fills it from frame XrvYXOgsJD; game tiles come from the pages (registry). */
export interface LearnHub {
  title: string;
  lead: Rich;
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
  example?: { cards: CardSpec[]; caption: { ru: Rich; en: Rich } };
  /** Rich term page (Gutshot): sections per locale; absent → generic term page. */
  page?: { ru: Section[]; en: Section[]; faq: { ru: LearnPage["faq"]; en: LearnPage["faq"] } };
}
