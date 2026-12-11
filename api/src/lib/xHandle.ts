/**
 * Canonical form of an X (Twitter) handle as stored in Player.xHandle / MediaSource.xHandle (unique, compared with
 * plain `equals`): lowercase, without "@". Accepts "@Name", "Name" or a profile link (x.com / twitter.com).
 * Empty → null; anything that is not a valid handle (1–15 of A–Z, 0–9, _) → undefined.
 */
export function normalizeXHandle(raw: string): string | null | undefined {
  let v = raw.trim();
  if (!v) return null;
  const link = v.match(/^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/([^/?#\s]+)\/?(?:[?#].*)?$/i);
  if (link) v = link[1];
  v = v.replace(/^@+/, "");
  return /^[A-Za-z0-9_]{1,15}$/.test(v) ? v.toLowerCase() : undefined;
}

/** Normalizes `xHandle` in a write payload when it is a string (null/absent are left alone). */
export function normalizeXHandleField<T extends Record<string, unknown>>(data: T): { data: T } | { error: string } {
  if (typeof data.xHandle !== "string") return { data };
  const v = normalizeXHandle(data.xHandle);
  if (v === undefined) return { error: `xHandle: not an X handle or profile link: ${data.xHandle}` };
  return { data: { ...data, xHandle: v } };
}
