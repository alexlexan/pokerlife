"use client";

import { useId, useState } from "react";
import { BookOpen, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { scrollIfSameHash } from "@/components/learn-nav";
import { useLearnNav } from "@/components/use-learn-nav";
import { isNavActive } from "@/lib/derive";
import { FOCUS_RING_INSET } from "@/lib/ui";
import { cn } from "@/lib/utils";

const SUB = cn("flex items-center gap-3 rounded-lg transition-colors hover:text-foreground", FOCUS_RING_INSET);

type MobileMenuLearnProps = { pathname: string; onNavigate: () => void };

/**
 * «Обучение» in the phone menu (Doop u8tUxbrbed): the row links to /learn, the chevron beside it unfolds the sections
 * inline — «Базовые правила», «Калькуляторы» and the two calculators. Unfolded from the start on a /learn page.
 */
export const MobileMenuLearn = ({ pathname, onNavigate }: MobileMenuLearnProps) => {
  const t = useTranslations("nav");
  const tl = useTranslations("learn.tools.hub");
  const items = useLearnNav();
  const active = isNavActive(pathname, "/learn");
  const [open, setOpen] = useState(active);
  const listId = useId();

  return (
    <div className={cn("rounded-2xl transition-colors", open && "bg-surface-2")}>
      <div className="flex items-center">
        <Link
          href="/learn"
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-3 rounded-[14px] p-2 py-2.5 transition-colors",
            !open && "hover:bg-surface-2",
            !open && active && "bg-surface-2",
            FOCUS_RING_INSET,
          )}
        >
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl text-brand", open ? "bg-surface" : "bg-surface-2")}>
            <BookOpen aria-hidden className="size-[22px]" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-base font-semibold">{t("learn")}</span>
            <span className="text-xs text-muted-foreground">{t("learnHint")}</span>
          </span>
        </Link>
        <button
          type="button"
          aria-label={t("learnSections")}
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((o) => !o)}
          className={cn("mr-1 grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl text-muted-foreground hover:text-foreground", FOCUS_RING_INSET)}
        >
          <ChevronDown aria-hidden className={cn("size-[18px] transition-transform duration-150", open && "rotate-180")} />
        </button>
      </div>

      <ul id={listId} hidden={!open} className="flex flex-col pr-3 pb-2 pl-[60px]">
        {items.map(({ key, href, tools }) => (
          <li key={key}>
            <Link
              href={href}
              onClick={(e) => {
                scrollIfSameHash(e, href, pathname);
                onNavigate();
              }}
              className={cn(SUB, "h-[38px] text-15 font-medium")}
            >
              <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-muted-foreground/70" />
              {t(key)}
            </Link>
            {tools && (
              <ul className="flex flex-col pl-[18px]">
                {tools.map(({ tool, href: toolHref }) => (
                  <li key={tool}>
                    <Link href={toolHref} onClick={onNavigate} className={cn(SUB, "h-[34px] text-sm text-muted-foreground")}>
                      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-brand" />
                      {tl(`${tool}.name`)}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};
