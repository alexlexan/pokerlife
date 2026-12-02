import { cache } from "react";
import { ApiError, apiFetchWithError } from "@/lib/api";
import type { PlayerDetail } from "@/types/api";

/** Server fetch options: cached by Next's data cache and refreshed in the background. */
export const revalidate = (seconds: number): RequestInit => ({ next: { revalidate: seconds } });

/**
 * One detail resource (`/posts`, `/players`, `/festivals`, `/streams` + slug) for a page and its metadata;
 * React `cache` dedupes the two calls in one request. The slug is URL-encoded here, once for every page.
 * `null` = the API says 404 (→ notFound()); anything else failing — API down, 5xx — throws, so the page
 * shows the error page and is never served as a 404 that search engines would drop.
 */
export const fetchDetail = cache(async <T,>(collection: string, slug: string, ttl: number): Promise<T | null> => {
  try {
    return await apiFetchWithError<T>(`${collection}/${encodeURIComponent(slug)}`, undefined, revalidate(ttl));
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}) as <T>(collection: string, slug: string, ttl: number) => Promise<T | null>;

/** The player profile (fresh within 5 minutes). */
export const getPlayer = (slug: string) => fetchDetail<PlayerDetail>("/players", slug, 300);

export { localName } from "@/lib/derive";

/** schema.org BreadcrumbList from [name, absolute url] pairs. */
export function breadcrumbList(items: [name: string, url: string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })),
  };
}
