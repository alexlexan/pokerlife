/** Comment pre-moderation: cheap, deterministic checks before anything is stored. */
import { maskProfanity } from "./profanity";

export const COMMENT_MAX_LENGTH = 1000;

export type CommentError = "empty" | "too_long" | "links" | "blocked" | "mention" | "daily_limit" | "duplicate";

/** Human text for each code (the code itself is the stable `error` the web maps to i18n). */
export const COMMENT_ERROR_MESSAGES: Record<CommentError, string> = {
  empty: "Comment is empty",
  too_long: `Comment is longer than ${COMMENT_MAX_LENGTH} characters`,
  links: "Links are not allowed in comments",
  blocked: "Comment did not pass moderation",
  mention: "You can mention only people from this discussion or players",
  daily_limit: "Daily comment limit reached — try again tomorrow",
  duplicate: "You have already posted this comment",
};

// ── Normalisation ────────────────────────────────────────────────────────────
// Characters that render as nothing and are used to split words past a filter («пиши в​лс»).
// ZWJ (U+200D) and variation selectors are kept: emoji are built from them.
const INVISIBLE_RE = /[­͏؜ᅟᅠ឴឵᠎​‌‎‏‪-‮⁠-⁤⁪-⁯ㅤ﻿]/g;

/** NFKC (fullwidth «ｔ．ｍｅ», «t․me» → «t.me») without the invisible characters, lower-cased. */
function base(text: string): string {
  return text.normalize("NFKC").replace(INVISIBLE_RE, "").toLowerCase();
}

// Cyrillic letters that look like Latin ones: «t.mе» (Cyrillic е), «рокеrок.соm».
const CYR_TO_LAT: Record<string, string> = {
  "а": "a", "в": "b", "е": "e", "ё": "e", "к": "k", "м": "m", "н": "h", "о": "o", "р": "p", "с": "c", "т": "t", "у": "y", "х": "x",
  "і": "i", "ј": "j", "ѕ": "s",
};
// Latin letters and digits that stand in for Cyrillic ones: «пр0мокод», «прoмокод» (Latin o).
const LAT_TO_CYR: Record<string, string> = {
  a: "а", b: "в", c: "с", e: "е", h: "н", k: "к", m: "м", o: "о", p: "р", t: "т", x: "х", y: "у",
  "0": "о", "3": "з", "6": "б", "@": "а", "ё": "е",
};
const mapChars = (s: string, table: Record<string, string>) => Array.from(s, (ch) => table[ch] ?? ch).join("");

/** Letters only, look-alikes folded to one script, repeats collapsed: «п р 0 м о к о д» → «промокод». */
function squeezed(text: string, table: Record<string, string>): string {
  return mapChars(base(text), table).replace(/[^\p{L}]+/gu, "").replace(/(.)\1+/gu, "$1");
}

// ── Links ───────────────────────────────────────────────────────────────────
const TLDS =
  "ru|com|net|org|io|me|xyz|bet|club|pro|top|site|online|info|biz|su|рф|casino|games|game|win|vip|live|app|cc|tv|ws|link|" +
  "click|shop|store|fun|space|website|pw|ly|gg|uk|de|kz|by|ua|eu|cloud|digital|world|today|best|poker|money|cash|partners";
// URLs, bare domains, Telegram links. «2.4M», «A.K.», «т.к.», «и т.д.» do not match (no TLD right after the dot).
const LINK_RE = new RegExp(
  `(https?:\\/\\/|www\\.|tg:\\/\\/|\\bt\\.me\\b|telegram\\.(me|dog)\\b|\\b[a-z0-9][a-z0-9-]*\\.(${TLDS})(?![\\p{L}\\p{N}]))`,
  "iu",
);
const SPOKEN_TLDS: Record<string, string> = { "ком": "com", "ру": "ru", "нет": "net", "орг": "org" };

/** The text the way a spammer means it to be read: «pokerok .com», «t . me», «pokerdom точка ком» → real domains. */
function linkView(text: string): string {
  return base(text)
    .replace(/[。｡]/g, ".")
    .replace(/\s*(?<!\p{L})(?:точка|dot)\s*(?=(?:ком|ру|рф|нет|орг|com|ru|net|org|io|me|bet)(?!\p{L}))/gu, ".")
    .replace(/\s+\.\s*/g, ".") // «pokerok .com», «t . me» (a space BEFORE a dot is never punctuation)
    .replace(/\.(ком|ру|нет|орг)(?!\p{L})/gu, (_, t: string) => `.${SPOKEN_TLDS[t]}`);
}

function hasLink(text: string): boolean {
  const view = linkView(text);
  return LINK_RE.test(view) || LINK_RE.test(mapChars(view, CYR_TO_LAT));
}

// ── Mentions ────────────────────────────────────────────────────────────────
/**
 * @-words that could be Telegram usernames (Latin, digits, «_», 4–32), folded to Latin lower case.
 * «@Иван» is a reply to a person on the site and never one of these; «@рokerbonus» (Cyrillic р) is.
 */
export function telegramHandles(text: string): string[] {
  const out = new Set<string>();
  for (const m of base(text).matchAll(/(?<![\p{L}\p{N}_])@([\p{L}\p{N}_]{4,32})/gu)) {
    const raw = m[1];
    const latin = mapChars(raw, CYR_TO_LAT);
    if (/^[a-z0-9_]+$/.test(latin) && /[a-z0-9_]/.test(raw)) out.add(latin);
  }
  return [...out];
}

/** Folds a name the way `telegramHandles` folds a handle, without spaces, «_», «.» and «-». */
export function mentionKey(name: string): string {
  return mapChars(base(name), CYR_TO_LAT).replace(/[\s_.-]+/g, "");
}

/**
 * A handle is fine when it names someone from the discussion or a player: the whole name or its first
 * word («@John» for «John Smith» — the reply button writes «@Name »), ignoring spaces and «_».
 */
export function isKnownMention(handle: string, names: string[]): boolean {
  const h = handle.replace(/_/g, "");
  return names.some((n) => {
    const key = mentionKey(n);
    const words = base(n).split(/\s+/).map((w) => mentionKey(w));
    return key === h || key.startsWith(h) || words.includes(h);
  });
}

// ── Spam phrases ────────────────────────────────────────────────────────────
// Typical spam in poker communities: affiliate codes, "earn money" offers, DMs. Compared squeezed
// (letters only, repeats collapsed), so spaces, digits-for-letters and «промо код» do not get through.
const BLOCKED_RU = [
  "промокод", "бонус на депозит", "бездепозитн", "фриспин", "заработок без вложений", "заработок в интернете",
  "пассивный доход", "пиши в лс", "пишите в лс", "пиши в личку", "пишите в личку", "пиши в директ", "ставки на спорт",
  "казино онлайн", "онлайн казино", "реферальн", "реф ссылк", "рефссылк", "бонус код", "переходи по ссылке",
  "ссылка в профиле", "ссылка в био",
].map((p) => squeezed(p, LAT_TO_CYR));
const BLOCKED_EN = [
  "promo code", "promocode", "bonus code", "free spins", "deposit bonus", "passive income", "earn money online",
  "referral link", "link in bio", "text me on telegram", "online casino", "sports betting",
].map((p) => squeezed(p, CYR_TO_LAT));

function hasSpamPhrase(text: string): boolean {
  const ru = squeezed(text, LAT_TO_CYR);
  const en = squeezed(text, CYR_TO_LAT);
  return BLOCKED_RU.some((p) => ru.includes(p)) || BLOCKED_EN.some((p) => en.includes(p));
}

// ── Public checks ───────────────────────────────────────────────────────────
export type CommentCheck =
  | { ok: true; text: string; handles: string[] }
  | { ok: false; error: CommentError };

/**
 * Validates a comment and returns the text to store: trimmed, without invisible characters, with swear
 * words masked. `handles` are possible Telegram usernames the route must still allow (`isKnownMention`).
 */
export function validateComment(raw: unknown): CommentCheck {
  const text =
    typeof raw === "string" ? raw.replace(INVISIBLE_RE, "").trim().replace(/\n{3,}/g, "\n\n") : "";
  if (!text) return { ok: false, error: "empty" };
  if (text.length > COMMENT_MAX_LENGTH) return { ok: false, error: "too_long" };
  if (hasLink(text)) return { ok: false, error: "links" };
  if (hasSpamPhrase(text)) return { ok: false, error: "blocked" };
  return { ok: true, text: maskProfanity(text), handles: telegramHandles(text) };
}

/**
 * The name shown next to a comment. Google names are free text: a name that advertises (a link,
 * a spam phrase, a Telegram @handle) is not shown at all (null → «Аноним» on the web), swear words are masked.
 */
export function publicName(name: string | null): string | null {
  if (!name) return null;
  const clean = name.replace(INVISIBLE_RE, "").trim();
  if (!clean || hasLink(clean) || hasSpamPhrase(clean) || /@[\p{L}\p{N}_]{3,}/u.test(clean)) return null;
  return maskProfanity(clean);
}
