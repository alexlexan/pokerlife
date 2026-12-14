// web/src/lib/learn/tools/use-query-sync.ts — keeps a calculator's own query params (`keys`) equal to `query` with
// history.replaceState: no RSC request, no scroll, no history entry (Next keeps useSearchParams in sync with it).
// Other params (utm_source…) are kept as they are. Writes only when the URL differs, and the state is never re-read
// from the URL after mount, so state → URL never loops.
"use client";
import { useEffect } from "react";
import { mergeQuery } from "./url";

export function useQuerySync(query: string, keys: readonly string[]) {
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    const current = search.replace(/^\?/, "");
    const next = mergeQuery(current, query, keys);
    if (next !== current) window.history.replaceState(window.history.state, "", `${pathname}${next ? `?${next}` : ""}${hash}`);
  }, [query, keys]);
}
