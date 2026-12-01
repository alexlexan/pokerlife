/** Comment pre-moderation: cheap, deterministic checks before anything is stored. */

export const COMMENT_MAX_LENGTH = 1000;

export type CommentError = "empty" | "too_long" | "links" | "blocked";

/** Human text for each code (the code itself is the stable `error` the web maps to i18n). */
export const COMMENT_ERROR_MESSAGES: Record<CommentError, string> = {
  empty: "Comment is empty",
  too_long: `Comment is longer than ${COMMENT_MAX_LENGTH} characters`,
  links: "Links are not allowed in comments",
  blocked: "Comment did not pass moderation",
};

// URLs, bare domains with common TLDs, Telegram links. "2.4M" or "A.K." do not match (no TLD after the dot).
const LINK_RE =
  /(https?:\/\/|www\.|t\.me\/|telegram\.me\/|\b[a-z0-9][a-z0-9-]*\.(ru|com|net|org|io|me|xyz|bet|club|pro|top|site|online|info|biz|su|рф)\b)/i;

// Typical spam in poker communities: affiliate codes, "earn money" offers, DMs.
const BLOCKED_PHRASES = [
  "промокод",
  "промо-код",
  "бонус на депозит",
  "заработок без вложений",
  "пассивный доход",
  "пиши в лс",
  "пишите в лс",
  "пиши в личку",
  "ставки на спорт",
  "казино онлайн",
  "онлайн казино",
];

export function validateComment(raw: unknown): { ok: true; text: string } | { ok: false; error: CommentError } {
  const text = typeof raw === "string" ? raw.trim().replace(/\n{3,}/g, "\n\n") : "";
  if (!text) return { ok: false, error: "empty" };
  if (text.length > COMMENT_MAX_LENGTH) return { ok: false, error: "too_long" };
  if (LINK_RE.test(text)) return { ok: false, error: "links" };
  const lower = text.toLowerCase();
  if (BLOCKED_PHRASES.some((p) => lower.includes(p))) return { ok: false, error: "blocked" };
  return { ok: true, text };
}
