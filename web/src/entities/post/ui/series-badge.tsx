"use client";

import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { localName, shortSeriesName } from "@/lib/derive";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { PostFestival } from "@/types/api";

type SeriesBadgeProps = {
  festival: PostFestival | null | undefined;
  className?: string;
};

/** The series a post is about (WSOP, EPT…), in a feed card's footer; links to the series page. */
export const SeriesBadge = ({ festival, className }: SeriesBadgeProps) => {
  const locale = useLocale();
  if (!festival) return null;
  const label = festival.series || shortSeriesName(localName(festival, locale));
  return (
    <Link
      href={`/events/${festival.slug}`}
      // the card opens the post modal on click; the badge goes to the series instead
      onClick={(e) => e.stopPropagation()}
      title={localName(festival, locale)}
      className={cn(
        FOCUS_RING,
        "inline-flex h-6 max-w-[140px] shrink-0 items-center truncate rounded-full border border-ink/12 px-2.5 text-xs font-semibold text-foreground/80 transition-colors hover:border-brand/50 hover:text-brand",
        className,
      )}
    >
      <span className="truncate">{label}</span>
    </Link>
  );
};
