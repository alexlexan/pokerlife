/**
 * Profanity masking (RU + EN) for comments and display names: a matched word keeps its first
 * letter and the rest becomes «*» («хуйня» → «х****»). Words are checked one by one after
 * normalisation (case, ё, look-alike Latin/Cyrillic letters, digits standing in for letters,
 * repeated letters), and the roots are anchored so ordinary words that merely contain the letters
 * stay intact: «рубля», «оскорблять», «страхуй», «мудрый», «мандарин», «shiitake», «Scunthorpe».
 */

// Look-alikes written instead of Cyrillic letters: «xуй», «пи3да», «6лядь», «eб@ть».
const TO_CYR: Record<string, string> = {
  a: "а", b: "в", c: "с", e: "е", h: "н", k: "к", m: "м", o: "о", p: "р", t: "т", x: "х", y: "у",
  "0": "о", "3": "з", "4": "ч", "6": "б", "@": "а", "ё": "е",
};
// Look-alikes written instead of Latin letters: «fυck», «sh1t», «b1tch», «$hit», Cyrillic «а/е/о/с…».
const TO_LAT: Record<string, string> = {
  "а": "a", "в": "b", "е": "e", "к": "k", "м": "m", "н": "h", "о": "o", "р": "p", "с": "c", "т": "t", "у": "y", "х": "x",
  "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "$": "s", "@": "a", "7": "t", "υ": "u",
};

const map = (s: string, table: Record<string, string>) => Array.from(s, (ch) => table[ch] ?? ch).join("");
/** «хууууй» → «хуй», «fuuuck» → «fuck». */
const squeeze = (s: string) => s.replace(/(.)\1+/gu, "$1");

// No bare «с»/«в»/«о» before «еб»: «себастьян», «вебинар». They are fine before «ху» (охуеть, схуяли).
const RU_PREFIX_EB = "(?:по|на|за|от|отъ|объ|до|вы|разъ|рас|при|подъ|пере|недо|у|съ|въ|про)?";
const RU_PREFIX_HU = "(?:по|на|за|ни|от|об|до|вы|рас|при|под|пере|у|с|в|о|про)?";
const RU_ROOTS: RegExp[] = [
  new RegExp(`^${RU_PREFIX_HU}ху(?:[йеяю]|ли$|ле$)`), // хуй, хуево, хуя, нахуя, похуй, хули — but not «страхуй», «хулиган», «худой»
  /п[иеё]зд/, // пизда, спиздил, пездец
  new RegExp(`^${RU_PREFIX_EB}[её]б(?:а|у|о|л|н|и|ё|ош|ыв|ен)`), // ебать, заебал, уебок, наебнулся, отъебись
  /^долбо[её]б/, // долбоёб (ёбаный, заёбанный — the rule above; a bare «ебан» inside a word is «небанальный»)
  /^бля/, // бля, блять, блядь — «рубля», «употреблять» do not start with it
  /^сук(?:а|и|е|у|ой|ам|ами|ах|ин|ина|ины|ин[оа]?м?)$/, // сука, сукин
  /^муд(?:[ао]к|ил|озвон|ач)/, // мудак, мудила — not «мудрый»
  /^пид(?:о|а)?р/, // пидор, пидарас, пидр
  /залуп/,
  /^г[ао]нд[оа]н/,
  /^шлюх/,
  /^манд(?:а|ы|е|у|ой|авошк)$/, // манда — not «мандарин», «мандат»
  new RegExp(`^${RU_PREFIX_HU}дроч`),
];
const EN_ROOTS: RegExp[] = [
  /^(?:mother|motha|mutha)?f+u*c*k+(?:s|ed|er|ers|in|ing|off|up|wit|face|head|tard)?$/, // fuck, fck, fucking, motherfucker
  /^(?:bull|horse|dip|chicken)?sh[i]+t(?:s|ty|ter|head|hole|ting|show|faced)?$/, // shit, bullshit — not «shiitake»
  /^cunts?$/,
  /^b[i]+tch(?:es|y|ing)?$/,
  /^(?:ass|arse)holes?$/,
  /^dickheads?$/,
  /^whores?$/,
  /^sluts?$/,
  /^n[i]+gg(?:er|a|az|ers|as)$/,
  /^fag(?:got|gots|s)?$/,
  /^bastards?$/,
  /^wank(?:er|ers|ing)?$/,
  /^twats?$/,
  /^pussy$/,
];

// A word: letters, digits and the symbols people use in place of letters («$hit», «eб@ть»).
const WORD_RE = /[\p{L}\p{N}@$]+/gu;
const HAS_CYR = /[а-яё]/;
const HAS_LAT = /[a-z]/;

/** True when one word (as written) is a swear word in Russian or English. */
export function isProfane(word: string): boolean {
  const lower = word.toLowerCase().replace(/^@+|@+$/g, "");
  if (!lower) return false;
  // Pure digits/symbols are never words («2.4», «@»); a mixed word is checked in both scripts.
  if (HAS_CYR.test(lower) || HAS_LAT.test(lower)) {
    const ru = squeeze(map(lower, TO_CYR));
    if (HAS_CYR.test(ru) && RU_ROOTS.some((re) => re.test(ru))) return true;
    const en = squeeze(map(lower, TO_LAT));
    // «shit»/«fuck» squeezed lose nothing; «ass» never reaches here as a root on its own (pass, bass, class).
    if (EN_ROOTS.some((re) => re.test(en) || re.test(map(lower, TO_LAT)))) return true;
  }
  return false;
}

/** Masks every swear word: first letter kept, the rest «*». Everything else is left as written. */
export function maskProfanity(text: string): string {
  return text.replace(WORD_RE, (word) => {
    if (!isProfane(word)) return word;
    const [first, ...rest] = Array.from(word);
    return first + "*".repeat(rest.length);
  });
}
