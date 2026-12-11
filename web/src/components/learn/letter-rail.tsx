"use client";
// The glossary A–Z rail: anchors to the letter groups, letters without terms disabled. Its own small client module
// (the index view and term pages share it), so term pages ship none of the index's client code. Client, not
// server: as a server component its 27 styled links would be sent again in the RSC payload of every term page.
import { useTranslations } from "next-intl";
import { LETTERS, letterId } from "@/lib/learn/glossary-sort";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

/** The A–Z rail: anchors to the letter groups, letters without terms disabled. */
export function LetterRail({
  present,
  active,
  base = "",
  onPick,
  className,
  itemClassName,
}: {
  /** Letters that have terms. */
  present: readonly string[];
  active?: string;
  /** Prefix of the anchor links («/learn/glossary» from a term page). */
  base?: string;
  onPick?: (l: string) => void;
  className?: string;
  itemClassName?: string;
}) {
  const t = useTranslations("learn.glossary");
  return (
    <nav aria-label={t("letters")} className={className}>
      {LETTERS.map((l) => {
        const cls = cn(
          "grid h-8 flex-none place-items-center rounded-[9px] border text-13 font-semibold whitespace-nowrap md:h-[34px] md:text-[13.5px]",
          l === "0–9" ? "px-2" : "w-8 md:w-[34px]",
          itemClassName,
        );
        if (!present.includes(l))
          return (
            <span key={l} aria-disabled className={cn(cls, "border-transparent text-muted-foreground/55")}>
              {l}
            </span>
          );
        return (
          <a
            key={l}
            href={`${base}#${letterId(l)}`}
            onClick={onPick ? () => onPick(l) : undefined}
            aria-current={l === active ? "location" : undefined}
            className={cn(
              cls,
              FOCUS_RING,
              l === active
                ? "border-brand-solid bg-brand-solid text-brand-foreground"
                : "border-line bg-surface text-ink hover:border-brand/45",
            )}
          >
            {l}
          </a>
        );
      })}
    </nav>
  );
}
