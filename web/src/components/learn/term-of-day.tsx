"use client";
// «Термин дня» box (glossary index bottom row, term page aside). The term follows the viewer's local date, so it is
// picked after hydration: the server HTML and the first client render show a placeholder in a box of the usual height
// (no hydration mismatch, little or no jump). The index passes its terms as `pool`; a term page has no pool and fetches
// the static JSON once.
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Link } from "@/i18n/navigation";
import { localDay, pickTermOfDay, termOfDayUrl, type TermOfDayItem } from "@/lib/learn/term-of-day";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { RichText } from "./rich-text";

const noSubscribe = () => () => {};
/** Today's local day in the browser; null on the server and during hydration. */
const useToday = () => useSyncExternalStore(noSubscribe, () => localDay(new Date()), () => null);

export function TermOfDay({ pool, className }: { pool?: readonly TermOfDayItem[]; className?: string }) {
  const t = useTranslations("learn.glossary");
  const locale = useLocale();
  const day = useToday();
  const [fetched, setFetched] = useState<TermOfDayItem[] | null>(null);

  useEffect(() => {
    if (pool) return;
    let live = true;
    fetch(termOfDayUrl(locale))
      .then((r) => (r.ok ? r.json() : null))
      .then((d: unknown) => {
        if (live && Array.isArray(d)) setFetched(d as TermOfDayItem[]);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [pool, locale]);

  const term = day === null ? undefined : pickTermOfDay(pool ?? fetched ?? [], day);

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
