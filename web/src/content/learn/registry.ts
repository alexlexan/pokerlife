// web/src/content/learn/registry.ts — the list of learn pages and their loaders.
// A page is live when its slug is listed here AND `ru/<slug>.ts` + `en/<slug>.ts` exist (each `export default`
// a LearnPage). To add one: write both files, then uncomment its slug below. Routes, the hub, «Читайте также»,
// the sitemap and content.test.ts all read these lists, so nothing else changes.
import { routing } from "@/i18n/routing";
import type { Locale } from "@/lib/seo";
import type { CardSpec, LearnHub, LearnPage, Level, TileTone } from "./types";

/** Game-rules pages (/learn/<slug>) in hub order; commented slugs have no content yet. */
export const GAME_SLUGS = [
  "texas-holdem",
  // "omaha",
  // "omaha-hi-lo",
  // "short-deck",
  // "seven-card-stud",
  // "five-card-stud",
  // "razz",
  // "2-7-triple-draw",
  // "badugi",
  // "ofc",
  // "horse",
  // "8-game",
  // "stud-hi-lo",
  // "big-o",
  // "2-7-single-draw",
  // "2-7-ofc",
  // "taiwanese",
  // "bomb-pots",
  // "big-bet-mix",
  // "dealers-choice",
] as const;
export type GameSlug = (typeof GAME_SLUGS)[number];

/** Games shown as big GameTiles on the hub from md (frame XrvYXOgsJD); the rest are compact links. */
export const HUB_FEATURED: readonly string[] = ["texas-holdem", "omaha", "short-deck", "seven-card-stud"];

/** Guide pages with their own route folder (app/[locale]/learn/<slug>); uncomment when the content lands. */
export const GUIDE_SLUGS = [
  "hand-rankings",
] as const;

/** Every page loadPage serves: the games, then the guides. */
export const PAGE_SLUGS: readonly string[] = [...GAME_SLUGS, ...GUIDE_SLUGS];

const isLocale = (l: string): l is Locale => (routing.locales as readonly string[]).includes(l);

// Static paths inside a template literal: the bundler includes every module under ./ru and ./en, so pages stay
// static and a new page needs no import line. The slug is checked against PAGE_SLUGS before importing.
export async function loadPage(locale: string, slug: string): Promise<LearnPage | null> {
  if (!isLocale(locale) || !PAGE_SLUGS.includes(slug)) return null;
  const mod = (await import(`./${locale}/${slug}`)) as { default: LearnPage };
  return mod.default;
}

export async function loadHub(locale: string): Promise<LearnHub | null> {
  if (!isLocale(locale)) return null;
  const mod = (await import(`./${locale}/hub`)) as { default: LearnHub };
  return mod.default;
}

/** A page as a GameTile (hub grid, «Читайте также»); the shape of LearnPageView's RelatedItem. */
export interface LearnTile {
  slug: string;
  tone: TileTone;
  name: string;
  text: string;
  level: Level;
  minutes: number;
  cards: CardSpec[];
  abbr?: string;
}

export async function loadTile(locale: string, slug: string): Promise<LearnTile | null> {
  const page = await loadPage(locale, slug);
  if (!page) return null;
  return {
    slug,
    tone: page.tile?.tone ?? "green",
    name: page.tile?.name ?? page.title,
    text: page.tile?.text ?? "",
    level: page.level,
    minutes: page.minutes,
    cards: page.tile?.cards ?? [],
    abbr: page.tile?.abbr,
  };
}

/** Tiles for `slugs` in order, skipping slugs that have no content (yet). */
export async function loadTiles(locale: string, slugs: readonly string[]): Promise<LearnTile[]> {
  const tiles = await Promise.all(slugs.map((s) => loadTile(locale, s)));
  return tiles.filter((t): t is LearnTile => t !== null);
}
