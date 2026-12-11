// web/src/lib/learn/term-seo.ts — <title> and meta description of a glossary term page. Hand-written ones
// (content/learn/glossary-seo.ts) win; the rest follow the template: RU title with the Cyrillic name first
// («Гатшот (gutshot) — что это в покере»), except acronyms and games, which lead with the Latin name as the site and
// searchers write them («VPIP (добровольный вход в банк) в покере», «Badugi (бадуги) — что это в покере»); EN «What
// does X mean in poker?»; and a description of whole sentences of the definition, never cut with «…».
import { TERM_SEO } from "@/content/learn/glossary-seo";
import type { GlossaryTerm } from "@/content/learn/types";
import type { Locale } from "@/lib/seo";
import { richToPlain } from "./cards";

/** The layout appends " | PokerLife" (12 chars): 48 keeps the rendered title within 60. */
export const TITLE_MAX = 48;
export const DESCRIPTION_MAX = 155;
/** Shorter descriptions get a closing line about what else the page has. */
const THIN = 90;

/** Headwords that stay capitalised inside a Russian title (proper names). */
const KEEP_CASE = new Set(["broadway", "mississippi-straddle"]);

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The headword inside a title: «gutshot», but «Big Slick», «ITM», «Hold'em» (games) as written. */
function enInText(t: GlossaryTerm): string {
  const rest = t.en.slice(1);
  return t.cat === "games" || KEEP_CASE.has(t.slug) || /[A-Z]/.test(rest) ? t.en : t.en.charAt(0).toLowerCase() + rest;
}

/** «VPIP», «TAG / LAG», «HORSE»: written in capitals. */
const isAcronym = (en: string) => /^[A-Z0-9]{2,}( \/ [A-Z0-9]{2,})?$/.test(en);

const fit = (candidates: string[]) => candidates.find((c) => c.length <= TITLE_MAX) ?? candidates[candidates.length - 1];

function templateTitle(t: GlossaryTerm, locale: Locale): string {
  const en = enInText(t);
  if (locale === "en")
    return t.cat === "games"
      ? fit([`What is ${t.en} in poker?`, `${t.en} in poker: meaning`, t.en])
      : fit([`What does ${en} mean in poker?`, `${cap(en)} in poker: meaning`, `${cap(en)} (poker term)`, t.en]);
  if (t.cat === "games" || isAcronym(t.en)) {
    // the first Russian name that is not just the Latin one again («модель ICM», «HORSE»)
    const alt = t.ru
      .split(",")
      .map((x) => x.trim())
      .find((x) => x && !x.toLowerCase().includes(t.en.toLowerCase()));
    const named = alt ? [`${t.en} (${alt}) — что это в покере`, `${t.en} (${alt}) в покере`] : [];
    return fit([...named, `${t.en} — что это в покере`, `${t.en} в покере`, t.en]);
  }
  const ru = cap(t.ru.split(",")[0].trim());
  if (ru.toLowerCase() === en.toLowerCase()) return fit([`${t.en} — что это в покере`, `${t.en} в покере`, t.en]);
  return fit([`${ru} (${en}) — что это в покере`, `${ru} (${en}) в покере`, `${ru} — что это в покере`, `${ru} в покере`, ru]);
}

/** Sentences of plain text: split after . ! ? when the next one starts with a capital, a digit or a quote. */
export function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-ZА-ЯЁ0-9«"“])/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Whole sentences up to `max`. A first sentence that is too long is cut at its last clause break (: ; —), or at
 *  a comma when that leaves too little, and closed with a full stop. */
function leadingSentences(text: string, max: number): string {
  const parts = sentences(text);
  let out = "";
  for (const s of parts) {
    const next = out ? `${out} ${s}` : s;
    if (next.length > max) break;
    out = next;
  }
  if (out) return out;
  const first = parts[0] ?? text;
  const at = (marks: string[]) => Math.max(...marks.map((m) => first.lastIndexOf(m, max - 2)));
  let cut = at([": ", "; ", " — "]);
  if (cut < THIN) cut = Math.max(cut, at([", "]));
  if (cut <= 0) cut = first.lastIndexOf(" ", max - 2);
  return `${first.slice(0, cut).trimEnd()}.`;
}

function closingLine(t: GlossaryTerm, locale: Locale): string {
  const ex = !!t.example || !!t.page;
  const see = !!(t.page?.see ?? t.see)?.length;
  if (locale === "ru") {
    if (ex && see) return "Пример с картами и связанные термины.";
    if (ex) return "С примером на картах.";
    return see ? "Значение и связанные термины." : "Значение простыми словами.";
  }
  if (ex && see) return "With a card example and related terms.";
  if (ex) return "With a card example.";
  return see ? "Meaning and related terms." : "The meaning in plain words.";
}

function templateDescription(t: GlossaryTerm, locale: Locale): string {
  const body = leadingSentences(richToPlain(t.def[locale]).replace(/\s+/g, " ").trim(), DESCRIPTION_MAX);
  if (body.length >= THIN) return body;
  const withClose = `${body} ${closingLine(t, locale)}`;
  return withClose.length <= DESCRIPTION_MAX ? withClose : body;
}

export function termSeo(t: GlossaryTerm, locale: Locale): { title: string; description: string } {
  const own = TERM_SEO[t.slug]?.[locale];
  return {
    title: own?.title ?? templateTitle(t, locale),
    description: own?.description ?? templateDescription(t, locale),
  };
}
