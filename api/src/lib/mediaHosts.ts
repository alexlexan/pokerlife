/** Hosts our media library serves from (S3 behind the novps CDN); avatars/photos/covers must live there. */
export const DEFAULT_MEDIA_HOSTS = ["life-ynoig.cdn.europe.novps.app"];

/** `MEDIA_HOSTS` env (comma-separated host names), else the default CDN host. */
export function mediaHosts(env: string | undefined = process.env.MEDIA_HOSTS): string[] {
  const hosts = (env ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  return hosts.length ? hosts : DEFAULT_MEDIA_HOSTS;
}

/** null when `url` is an https URL on one of `hosts`, else the reason (for a 400). */
export function mediaUrlError(key: string, url: string, hosts: string[] = mediaHosts()): string | null {
  let u: URL | null = null;
  try {
    u = new URL(url);
  } catch {
    // reported below
  }
  if (u && u.protocol === "https:" && hosts.includes(u.hostname.toLowerCase())) return null;
  return `${key} must be an https URL on our media CDN (${hosts.join(", ")}): upload via \`NR media upload\` first, then use the url it returns`;
}
