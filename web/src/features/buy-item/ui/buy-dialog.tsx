"use client";
// web/src/features/buy-item/ui/buy-dialog.tsx — confirm a purchase (prizes ask for room nick / tournament wish).
// The body is keyed by the item id: a new item gets a fresh request id, empty details and a clean mutation.
import { useId, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { pill } from "@/components/ui/pill";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { buyErrorKey, itemTitle } from "@/entities/shop";
import type { ShopItem } from "@/types/api";
import { useBuyItem } from "../model/use-buy-item";

export type BuyDialogProps = {
  item: ShopItem | null;
  /** null = unknown: the «Останется» row is hidden */
  balance: number | null;
  onClose: () => void;
};

export const BuyDialog = ({ item, balance, onClose }: BuyDialogProps) => {
  const t = useTranslations("shop");
  if (!item) return null;
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-[440px] p-6" closeLabel={t("buy.close")}>
        <BuyDialogBody key={item.id} item={item} balance={balance} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
};

type BuyDialogBodyProps = { item: ShopItem; balance: number | null; onClose: () => void };

const BuyDialogBody = ({ item, balance, onClose }: BuyDialogBodyProps) => {
  const t = useTranslations("shop");
  const locale = useLocale();
  const format = useFormatter();
  const n = (v: number) => formatNumber(format, v);
  const buy = useBuyItem();
  const [requestId] = useState(() => crypto.randomUUID());
  const [details, setDetails] = useState("");
  const prize = item.category !== "PROFILE";
  const hintId = useId();

  return (
    <>
      <DialogTitle className="pr-10 font-display text-xl">{t("buy.title", { item: itemTitle(item, locale) })}</DialogTitle>
      {buy.isSuccess ? (
        <>
          <DialogDescription className="mt-3 text-15 text-muted-foreground">
            {prize ? t("buy.doneOrder") : t("buy.doneCosmetic")}
          </DialogDescription>
          <button type="button" onClick={onClose} className={cn(pill({ tone: "solid", size: "md" }), "mt-6 w-full")}>
            {t("buy.close")}
          </button>
        </>
      ) : (
        <>
          <dl className="mt-5 grid grid-cols-2 gap-3 text-15">
            <dt className="text-muted-foreground">{t("buy.price")}</dt>
            <dd className="num text-right">{n(item.price)}</dd>
            {balance != null && (
              <>
                <dt className="text-muted-foreground">{t("buy.after")}</dt>
                <dd className="num text-right">{n(Math.max(0, balance - item.price))}</dd>
              </>
            )}
          </dl>
          {prize && (
            <div className="mt-5">
              <label className="block">
                <span className="text-13 font-semibold">{t("buy.details")}</span>
                <textarea
                  value={details}
                  aria-describedby={hintId}
                  onChange={(e) => setDetails(e.target.value)}
                  maxLength={200}
                  rows={3}
                  className="mt-2 w-full resize-none rounded-xl border border-line bg-surface-2 p-3 text-15 outline-none focus:border-brand"
                />
              </label>
              <p id={hintId} className="mt-1 text-xs text-muted-foreground">{t("buy.detailsHint")}</p>
            </div>
          )}
          {buy.isError && <p role="alert" className="mt-4 text-13 text-brand-text">{t(buyErrorKey(buy.error))}</p>}
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={onClose} className={cn(pill({ tone: "ghost", size: "md" }), "flex-1")}>
              {t("buy.cancel")}
            </button>
            <button
              type="button"
              disabled={buy.isPending}
              onClick={() =>
                buy.mutate({ itemId: item.id, requestId, details: prize && details.trim() ? details.trim() : undefined })
              }
              className={cn(pill({ tone: "solid", size: "md" }), "flex-1")}
            >
              {t("buy.confirm", { price: n(item.price) })}
            </button>
          </div>
        </>
      )}
    </>
  );
};
