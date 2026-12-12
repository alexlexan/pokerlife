// web/src/widgets/shop/ui/my-orders.tsx — «Мои заказы»: the signed-in user's prize orders, newest first.
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { itemTitle } from "@/entities/shop";
import type { MyShop, ShopItem } from "@/types/api";
import { Coin } from "@/entities/points";
import { SectionHead } from "./section-head";

const STATUS_TONE: Record<MyShop["orders"][number]["status"], string> = {
  NEW: "bg-live/16 text-live-text",
  DONE: "bg-brand/14 text-brand-text",
  CANCELLED: "bg-surface-2 text-muted-foreground",
};

export type MyOrdersProps = { orders: MyShop["orders"]; items: readonly ShopItem[] };

export const MyOrders = ({ orders, items }: MyOrdersProps) => {
  const t = useTranslations("shop.orders");
  const locale = useLocale();
  const format = useFormatter();
  return (
    <section id="shop-orders" className="mt-10 scroll-mt-24">
      <SectionHead title={t("title")} />
      <ul className="divide-y divide-line overflow-hidden rounded-[20px] border border-ink/9 bg-surface">
        {orders.map((o) => {
          const item = items.find((i) => i.id === o.itemId);
          return (
            <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 md:px-5">
              <div className="min-w-0 flex-1">
                <b className="block text-sm font-semibold">{item ? itemTitle(item, locale) : o.itemId}</b>
                <span className="block text-xs text-muted-foreground">
                  {format.dateTime(new Date(o.createdAt), { day: "numeric", month: "long", year: "numeric" })}
                </span>
                {o.note && <p className="mt-1 text-13 text-muted-foreground">{o.note}</p>}
              </div>
              <span className="num inline-flex items-center gap-1.5 text-sm">
                <Coin />
                {formatNumber(format, o.price)}
              </span>
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", STATUS_TONE[o.status])}>{t(o.status)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
