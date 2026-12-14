// web/src/lib/learn/tools/use-query-sync.ts — keeps a calculator's own query params (`keys`) equal to `query`
// with router.replace (no scroll, no history entry). Other params (utm_source…) are kept as they are. Runs only
// when the URL differs, so state → URL never loops (the state is not re-read from the URL).
"use client";
import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { mergeQuery } from "./url";

export function useQuerySync(query: string, keys: readonly string[]) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const current = searchParams.toString();
  const next = mergeQuery(current, query, keys);
  useEffect(() => {
    if (next !== current) router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
  }, [next, current, pathname, router]);
}
