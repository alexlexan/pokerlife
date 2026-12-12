"use client";

import { useTranslations } from "next-intl";
import { useMyCounts } from "@/entities/viewer";
import { Link, usePathname } from "@/i18n/navigation";
import { FOCUS_RING_INSET } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { ME_TABS, activeTab } from "../lib/tabs";

/** «Профиль / Мои прогнозы / Подписки» — links styled like SegmentedTabs (Doop SegItem). */
export const MeTabs = () => {
  const t = useTranslations("me.tabs");
  const current = activeTab(usePathname());
  const { data: counts } = useMyCounts();
  return (
    <nav className="no-scrollbar flex gap-1 overflow-x-auto">
      {ME_TABS.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={tab.id === current ? "page" : undefined}
          className={cn(
            "inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-3 text-sm sm:px-4 font-semibold transition-colors",
            FOCUS_RING_INSET,
            tab.id === current ? "bg-ink text-ground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {t.has(`short.${tab.id}`) ? (
            <>
              <span className="sm:hidden">{t(`short.${tab.id}`)}</span>
              <span className="hidden sm:inline">{t(tab.id)}</span>
            </>
          ) : (
            t(tab.id)
          )}
          {tab.count && !!counts?.[tab.count] && (
            <span
              className={cn(
                "grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold",
                tab.id === current ? "bg-brand text-brand-foreground" : "bg-surface-2 text-muted-foreground",
              )}
            >
              {counts[tab.count]}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
};
