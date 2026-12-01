import { cache } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { ApiError, apiFetchWithError } from "@/lib/api";
import { playerQuery } from "@/lib/queries";
import type { PlayerDetail } from "@/types/api";

/** Server fetch options: cached by Next's data cache and refreshed in the background. */
export const revalidate = (seconds: number): RequestInit => ({ next: { revalidate: seconds } });

/**
 * The player for metadata and the page (React `cache` dedupes the two calls in one request).
 * `null` = the API says 404; `undefined` = the API is unreachable/failing (the page throws → error page).
 */
export const getPlayer = cache(async (slug: string): Promise<PlayerDetail | null | undefined> => {
  try {
    return await apiFetchWithError<PlayerDetail>(`/players/${slug}`, undefined, revalidate(300));
  } catch (e) {
    return e instanceof ApiError && e.status === 404 ? null : undefined;
  }
});

/** Seed the client's `usePlayer(slug)` cache with an already fetched player. */
export function seedPlayer(qc: QueryClient, slug: string, player: PlayerDetail) {
  qc.setQueryData(playerQuery(slug).queryKey, player);
}

export { localName } from "@/lib/derive";

/** schema.org BreadcrumbList from [name, absolute url] pairs. */
export function breadcrumbList(items: [name: string, url: string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })),
  };
}
