"use client";
// web/src/features/buy-item/ui/buy-button.tsx — «Обменять» / «Ещё N» / «Скоро» / «Куплено» on a shop card.
import { useFormatter, useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAuthGuard } from "@/shared/api";
import type { ShopItem } from "@/types/api";

export type BuyButtonProps = {
  item: ShopItem;
  /** null = guest (balance unknown): the button shows «Обменять» and asks to sign in. */
  balance: number | null;
  owned: boolean;
  /** Title of the «Океан» badge to buy first, or null. */
  lockedBy: string | null;
  onBuy: (item: ShopItem) => void;
};

export const BuyButton = ({ item, balance, owned, lockedBy, onBuy }: BuyButtonProps) => {
  const t = useTranslations("shop.card");
  const format = useFormatter();
  const guard = useAuthGuard();
  const quiet = cn(pill({ tone: "ghost", size: "sm" }), "pointer-events-none text-muted-foreground");
  if (item.soon) return <span className={quiet}>{t("soon")}</span>;
  if (owned) return <span className={quiet}>{t("owned")}</span>;
  if (item.left === 0) return <span className={quiet}>{t("soldOut")}</span>;
  if (lockedBy) return <span className={quiet}>{t("needsPrev", { prev: lockedBy })}</span>;
  if (balance != null && balance < item.price)
    return <span className={cn(quiet, "bg-surface-2")}>{t("missing", { n: formatNumber(format, item.price - balance) })}</span>;
  return (
    <button type="button" onClick={guard(() => onBuy(item))} className={pill({ tone: "solid", size: "sm" })}>
      {t("buy")}
    </button>
  );
};
