/**
 * Base URL of the PokerLife API. On the server (SSR, sitemap, metadata) it is the address inside Docker
 * (API_INTERNAL_URL=http://api:4000): no TLS hop, no nginx rate limit keyed on the VPS's own IP.
 * In the browser it is the public NEXT_PUBLIC_API_URL.
 */
export function apiBase(onServer: boolean = typeof window === "undefined"): string {
  const pub = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
  return onServer ? process.env.API_INTERNAL_URL || pub : pub;
}
