export const SEEN_CAP = 2000;

export function normalizeUrl(raw: string): string {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    throw new Error(`not an http(s) URL: ${raw}`);
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error(`not an http(s) URL: ${raw}`);
  u.hash = "";
  for (const k of [...u.searchParams.keys()]) if (k.startsWith("utm_")) u.searchParams.delete(k);
  u.hostname = u.hostname.toLowerCase();
  const s = u.toString();
  return u.search ? s.replace(/\/\?/, "?") : s.replace(/\/$/, "");
}

export function mergeSeen(existing: string[], add: string[]): string[] {
  const out = [...existing];
  const set = new Set(existing);
  for (const raw of add) {
    const url = normalizeUrl(raw);
    if (set.has(url)) continue;
    set.add(url);
    out.push(url);
  }
  return out.slice(-SEEN_CAP);
}
