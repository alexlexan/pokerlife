/**
 * Remote image hosts that next/image may optimise — the single list behind next.config's
 * `images.remotePatterns` and the Avatar's `unoptimized` fallback. A leading `*.` matches exactly
 * one subdomain label (as in remotePatterns). Keep this file import-free: next.config loads it.
 * The three media-library hosts below are also the api's DEFAULT_MEDIA_HOSTS (api/src/lib/mediaHosts.ts,
 * the hosts agents may store media URLs on); keep both lists in sync (an api test checks it).
 */
export const IMAGE_HOSTS = [
  // Media library / post media / player photos / festival covers: S3_PUBLIC_URL (the novps CDN).
  "life-ynoig.cdn.europe.novps.app",
  // The bucket's S3 endpoint (path-style URLs) and the older public S3 host (stories uploads).
  "s3.europe.novps.app",
  "nl.s3.novps.app",
  // Legacy HendonMob player photos (the scraper).
  "pokerdb.thehendonmob.com",
  // Google account avatars (lh3, lh4, …).
  "*.googleusercontent.com",
  // Stream thumbnails and channel avatars: Twitch CDN, YouTube video thumbnails, YouTube channel avatars.
  "static-cdn.jtvnw.net",
  "i.ytimg.com",
  "yt3.ggpht.com",
] as const;

/** Whether `hostname` is in IMAGE_HOSTS (with `*.` wildcards). */
export function isImageHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return IMAGE_HOSTS.some((h) => {
    if (!h.startsWith("*.")) return host === h;
    const suffix = h.slice(1); // ".googleusercontent.com"
    return host.endsWith(suffix) && !host.slice(0, -suffix.length).includes(".") && host.length > suffix.length;
  });
}

/** next/image can optimise `src`: a local path, or an https URL on an allowed host. */
export function isOptimizableSrc(src: string): boolean {
  if (src.startsWith("/") && !src.startsWith("//")) return true;
  try {
    const u = new URL(src);
    return u.protocol === "https:" && isImageHost(u.hostname);
  } catch {
    return false;
  }
}
