"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { FOCUS_RING_INSET } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { ME_TABS, activeTab } from "../lib/tabs";

/** «Профиль / Мои прогнозы / Подписки» — links styled like SegmentedTabs (Doop SegItem). */
export const MeTabs = () => {
  const t = useTranslations("me.tabs");
  const current = activeTab(usePathname());
  return (
    <nav className="no-scrollbar flex gap-1 overflow-x-auto">
      {ME_TABS.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={tab.id === current ? "page" : undefined}
          className={cn(
            "inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
            FOCUS_RING_INSET,
            tab.id === current ? "bg-ink text-ground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {t(tab.id)}
        </Link>
      ))}
    </nav>
  );
};
