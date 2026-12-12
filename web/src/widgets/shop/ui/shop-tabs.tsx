"use client";
// web/src/widgets/shop/ui/shop-tabs.tsx — Все / Турниры / Мерч / Профиль / Подписки: scroll to the section;
// «Мои заказы · N» when there are orders: the last chip of the row on phones, on the right from md.
import { useState } from "react";
import { useTranslations } from "next-intl";
import { FOCUS_RING_INSET } from "@/lib/ui";
import { cn } from "@/lib/utils";

type TabId = "all" | "tourney" | "merch" | "profile" | "subs";

/** Section ids on the page; «Все» goes to the first section. */
const TARGET: Record<TabId, string> = {
  all: "shop-tourney",
  tourney: "shop-tourney",
  merch: "shop-merch",
  profile: "shop-profile",
  subs: "shop-subs",
};

const scrollTo = (id: string) =>
  document.getElementById(id)?.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    block: "start",
  });

export type ShopTabsProps = { counts: { all: number; tourney: number; profile: number }; ordersCount: number };

export const ShopTabs = ({ counts, ordersCount }: ShopTabsProps) => {
  const t = useTranslations("shop");
  const [active, setActive] = useState<TabId>("all");
  const tabs: { id: TabId; badge: string }[] = [
    { id: "all", badge: String(counts.all) },
    { id: "tourney", badge: String(counts.tourney) },
    { id: "merch", badge: t("tabs.soon") },
    { id: "profile", badge: String(counts.profile) },
    { id: "subs", badge: t("tabs.soon") },
  ];
  return (
    <div className="mt-10 flex items-center justify-between gap-4">
      <div className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:px-0">
        {tabs.map(({ id, badge }) => {
          const on = id === active;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setActive(id);
                scrollTo(TARGET[id]);
              }}
              className={cn(
                "inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
                FOCUS_RING_INSET,
                on ? "bg-ink text-ground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t(`tabs.${id}`)}
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-xs-plus",
                  on ? "bg-brand text-brand-foreground" : "bg-surface-2 text-muted-foreground",
                )}
              >
                {badge}
              </span>
            </button>
          );
        })}
        {ordersCount > 0 && (
          <button
            type="button"
            onClick={() => scrollTo("shop-orders")}
            className={cn(
              "inline-flex h-9 shrink-0 cursor-pointer items-center rounded-full px-4 text-sm font-semibold text-muted-foreground hover:text-foreground md:hidden",
              FOCUS_RING_INSET,
            )}
          >
            {t("myOrders")} · {ordersCount}
          </button>
        )}
      </div>
      {ordersCount > 0 && (
        <button
          type="button"
          onClick={() => scrollTo("shop-orders")}
          className={cn("hidden shrink-0 cursor-pointer text-13 text-muted-foreground hover:text-foreground md:block", FOCUS_RING_INSET)}
        >
          {t("myOrders")} · {ordersCount}
        </button>
      )}
    </div>
  );
};
