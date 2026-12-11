// parser/src/newsroom/translationCheck.ts — mechanical RU↔EN parity check of one story (`cards|posts check-translation`).
// It finds what a careful reader would: a number in one language only, a player named differently from the base
// (newsroom/guides/names.md), Cyrillic left in EN. It does not judge style — that is the translator's self-review.

export interface TextSide { title?: string | null; text?: string | null }
export interface PlayerName { slug: string; nameEn: string; nameRu?: string | null }
export interface Issue { kind: "numbers" | "player" | "cyrillic" | "quotes"; message: string }

/** Multiplier of an amount's suffix: K/к, M, B and the words (тыс., млн, миллионов, million…). */
function scaleOf(suffix: string): number {
  const w = suffix.toLowerCase();
  if (!w) return 1;
  if (w === "k" || w === "к" || w.startsWith("тыс") || w === "thousand") return 1e3;
  if (w === "m" || w === "млн" || w.startsWith("миллион") || w === "million") return 1e6;
  if (w === "b" || w === "млрд" || w.startsWith("миллиард") || w === "billion") return 1e9;
  return 1;
}

/** Numbers of 11 and up, or with a fraction: small integers are often spelled out («шестое место» / "sixth").
 *  Amounts are compared by value, so «$1,5 млн» = "$1.5M" = "$1,500,000" and «$50K» = "$50,000". */
export function extractNumbers(text: string): string[] {
  const t = text
    .replace(/(\d)[,\s  ](?=\d{3}(?!\d))/g, "$1") // thousands separators: $404,489 · 404 489
    .replace(/(\d)[,\s  ](?=\d{3}(?!\d))/g, "$1") // a second pass for 1,500,000
    .replace(/(\d),(?=\d)/g, "$1."); // RU decimal comma: 3,4 → 3.4
  const out = new Set<string>();
  const re = /(\d+(?:\.\d+)?)(?:([KkMBкК])(?![A-Za-zА-Яа-яЁё])|[\s\u00a0]*(тыс[а-я]*|млн|млрд|миллион[а-я]*|миллиард[а-я]*|thousand|million|billion)(?![A-Za-zА-Яа-яЁё]))?/g;
  for (const m of t.matchAll(re)) {
    const scale = scaleOf(m[2] ?? m[3] ?? "");
    const raw = m[1];
    if (scale === 1 && !raw.includes(".") && Number(raw) < 11) continue;
    out.add(String(Math.round(Number(raw) * scale * 100) / 100));
  }
  return [...out].sort((a, b) => Number(a) - Number(b));
}

const fold = (s: string) => s.toLowerCase().replace(/ё/g, "е");
const surname = (full: string) => full.trim().split(/\s+/).pop() ?? "";
/** A Russian surname declines (Толлерин → Толлерином): match its stem. */
const ruStem = (s: string) => (s.length > 4 ? s.slice(0, s.length - 2) : s);
const has = (text: string, word: string) => word.length > 1 && fold(text).includes(fold(word));

export function checkTranslation(ru: TextSide, en: TextSide, players: PlayerName[]): Issue[] {
  const ruText = [ru.title, ru.text].filter(Boolean).join("\n");
  const enText = [en.title, en.text].filter(Boolean).join("\n");
  const issues: Issue[] = [];

  const ruNums = extractNumbers(ruText);
  const enNums = extractNumbers(enText);
  const onlyRu = ruNums.filter((n) => !enNums.includes(n));
  const onlyEn = enNums.filter((n) => !ruNums.includes(n));
  if (onlyRu.length) issues.push({ kind: "numbers", message: `only in RU: ${onlyRu.join(", ")}` });
  if (onlyEn.length) issues.push({ kind: "numbers", message: `only in EN: ${onlyEn.join(", ")}` });

  const cyr = enText.match(/[А-Яа-яЁё][А-Яа-яЁё-]*/g);
  if (cyr) issues.push({ kind: "cyrillic", message: `Cyrillic in EN: ${[...new Set(cyr)].slice(0, 5).join(", ")}` });
  // names.md: Никита «Inner» Кузнецов / Nikita "Inner" Kuznetsov — each language has its own quote marks
  if (/[«»]/.test(enText)) issues.push({ kind: "quotes", message: "EN uses «» — English quotes are \"…\"" });
  if (/"/.test(ruText)) issues.push({ kind: "quotes", message: "RU uses \"…\" — Russian quotes are «…»" });

  for (const p of players) {
    const en = surname(p.nameEn);
    const ru = p.nameRu ? surname(p.nameRu) : null;
    const inRu = (ru !== null && has(ruText, ruStem(ru))) || has(ruText, en);
    if (ru && has(ruText, en) && fold(en) !== fold(ru)) {
      issues.push({ kind: "player", message: `${p.slug}: RU has Latin "${en}", the base has nameRu "${p.nameRu}"` });
    }
    if (inRu && !has(enText, en)) {
      issues.push({ kind: "player", message: `${p.slug}: named in RU, but EN has no "${en}" (nameEn "${p.nameEn}")` });
    }
  }
  return issues;
}
