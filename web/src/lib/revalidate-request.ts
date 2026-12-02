import { createHash, timingSafeEqual } from "node:crypto";

/** Header the API sends with REVALIDATE_SECRET (api/src/lib/revalidate.ts). */
export const REVALIDATE_SECRET_HEADER = "x-revalidate-secret";

/** Next rejects tags over 256 characters; a request never needs more than a few dozen. */
const MAX_TAG_LENGTH = 256;
const MAX_TAGS = 100;

/**
 * Constant-time check of the shared secret. Both sides are hashed first so the comparison takes the same time
 * whatever the length of the guess. An unset/empty expected secret rejects everything.
 */
export function secretMatches(given: string | null | undefined, expected: string | undefined): boolean {
  if (!expected || !given) return false;
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

/** `{ tags: string[] }` → the unique, non-empty tags; null when the body is not that shape. */
export function parseTags(body: unknown): string[] | null {
  const tags = (body as { tags?: unknown } | null)?.tags;
  if (!Array.isArray(tags) || tags.length === 0 || tags.length > MAX_TAGS) return null;
  if (!tags.every((t): t is string => typeof t === "string" && t.length > 0 && t.length <= MAX_TAG_LENGTH)) return null;
  return [...new Set(tags)];
}
