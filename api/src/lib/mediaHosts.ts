/**
 * Hosts our media library serves from; avatars/photos/covers/post media must live there.
 * Keep in sync with web/src/lib/image-hosts.ts (the web's next/image allow-list; a test checks it):
 * the novps CDN in front of the bucket, the bucket's S3 endpoint and the older public S3 host.
 */
export const DEFAULT_MEDIA_HOSTS = ["life-ynoig.cdn.europe.novps.app", "s3.europe.novps.app", "nl.s3.novps.app"];

function hostOf(url: string | undefined): string | null {
  if (!url?.trim()) return null;
  try {
    return new URL(url.trim()).hostname.toLowerCase() || null;
  } catch {
    return null;
  }
}

/**
 * Accepted media hosts: the defaults, plus the host of `S3_PUBLIC_URL` (the base URL our uploaders —
 * `NR media upload`, the TG parser — return), plus `MEDIA_HOSTS` (comma-separated host names).
 */
export function mediaHosts(
  env: string | undefined = process.env.MEDIA_HOSTS,
  s3PublicUrl: string | undefined = process.env.S3_PUBLIC_URL,
): string[] {
  const extra = (env ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  const s3 = hostOf(s3PublicUrl);
  return [...new Set([...DEFAULT_MEDIA_HOSTS, ...(s3 ? [s3] : []), ...extra])];
}

/** A video file by its extension (TG channel media: .mp4 etc.). */
export const isVideoUrl = (u: string) => /\.(mp4|webm|ogg|mov|m4v)(\?|$)/i.test(u);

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
