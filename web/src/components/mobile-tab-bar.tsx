"use client";

import { CalendarDays, House, Radio, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { isNavActive } from "@/lib/derive";
import { cn } from "@/lib/utils";

/** Doop TabBar: 4 tabs; Прогнозы, Обучение and the rest are in the header's ☰ menu (mobile-menu.tsx). */
const TABS = [
  { key: "home", href: "/", icon: House },
  { key: "players", href: "/players", icon: Users },
  { key: "streams", href: "/streams", icon: Radio },
  { key: "events", href: "/events", icon: CalendarDays },
] as const;

export function MobileTabBar() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 flex border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      {TABS.map(({ key, href, icon: Icon }) => (
        <Link
          key={key}
          href={href}
          className={cn(
            "flex flex-1 flex-col items-center gap-1 pb-2 pt-2.5 text-2xs font-semibold",
            isNavActive(pathname, href) ? "text-brand" : "text-muted-foreground",
          )}
        >
          <Icon className="size-6" />
          {t(key)}
        </Link>
      ))}
    </nav>
  );
}
