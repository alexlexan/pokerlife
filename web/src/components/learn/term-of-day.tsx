"use client";
// «Термин дня» box (glossary index bottom row, term page aside). The term follows the viewer's local date, so it is
// picked after hydration: the server HTML and the first client render show a placeholder in a box of the usual height
// (no hydration mismatch, little or no jump). The index passes its terms as `pool`; a term page passes the glossary
// size as `count` and fetches only today's static file (/learn-data/tod/<locale>/<n>.json, ~0.5 KB, cached a day),
// once per page load: later client navigations reuse it.
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Link } from "@/i18n/navigation";
import { localDay, pickTermOfDay, termOfDayIndex, termOfDayUrl, type TermOfDayItem } from "@/lib/learn/term-of-day";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { RichText } from "./rich-text";

const noSubscribe = () => () => {};
/** Today's local day in the browser; null on the server and during hydration. */
const useToday = () => useSyncExternalStore(noSubscribe, () => localDay(new Date()), () => null);

/** Fetched days by URL, shared by every term page of this page load. */
const fetchedTerms = new Map<string, Promise<TermOfDayItem | null>>();
const fetchTerm = (url: string) => {
  let p = fetchedTerms.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? (r.json() as Promise<TermOfDayItem>) : null))
      .catch(() => null);
    fetchedTerms.set(url, p);
  }
  return p;
};

export function TermOfDay({
  pool,
  count,
  className,
}: {
  /** Every term (the glossary index). */
  pool?: readonly TermOfDayItem[];
  /** Number of terms, when there is no pool (term pages): only the day's term is fetched. */
  count?: number;
  className?: string;
}) {
  const t = useTranslations("learn.glossary");
  const locale = useLocale();
  const day = useToday();
  const url = !pool && count && day !== null ? termOfDayUrl(locale, termOfDayIndex(count, day)) : null;
  const [fetched, setFetched] = useState<{ url: string; term: TermOfDayItem | null } | null>(null);

  useEffect(() => {
    if (!url) return;
    let live = true;
    void fetchTerm(url).then((term) => {
      if (live) setFetched({ url, term });
    });
    return () => {
      live = false;
    };
  }, [url]);

  const mine = fetched && fetched.url === url ? fetched : null;
  const term = day === null ? undefined : pool ? pickTermOfDay(pool, day) : mine?.term;

  return (
    <div className={cn("min-h-[200px]", className)}>
      <span className="eyebrow">{t("termOfDay")}</span>
      {term ? (
        <>
          <Link
            href={`/learn/glossary/${term.slug}`}
            className={cn("mt-1.5 block font-display text-[19px] hover:text-brand-text md:mt-2 md:text-[22px]", FOCUS_RING)}
          >
            {term.en}
          </Link>
          {term.ru && <span className="mt-0.5 block text-xs text-muted-foreground">{term.ru}</span>}
          <p className="mt-1.5 text-13 leading-[1.55] text-muted-foreground md:mt-2">
            <RichText text={term.def} />
          </p>
        </>
      ) : mine ? (
        // the file did not load (offline): a way on instead of a skeleton that never fills
        <Link
          href="/learn/glossary"
          className={cn("mt-1.5 block text-13 font-semibold text-brand-text hover:underline md:mt-2", FOCUS_RING)}
        >
          {t("wholeGlossary")} →
        </Link>
      ) : (
        <div aria-hidden className="animate-pulse">
          <div className="mt-2 h-[22px] w-2/5 rounded bg-line md:mt-2.5 md:h-[26px]" />
          <div className="mt-2.5 h-3 w-full rounded bg-line" />
          <div className="mt-2 h-3 w-11/12 rounded bg-line" />
          <div className="mt-2 h-3 w-3/5 rounded bg-line" />
        </div>
      )}
    </div>
  );
}
