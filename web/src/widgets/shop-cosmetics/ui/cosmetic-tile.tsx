// web/src/widgets/shop-cosmetics/ui/cosmetic-tile.tsx — one numbered cosmetic in the catalog (design vSeHaMmtJP tile).
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Coin } from "@/entities/points";

export type CosmeticTileProps = {
  /** Number in the catalog, 1–34. */
  n: number;
  title: string;
  price: string;
  preview: ReactNode;
  action: ReactNode;
  equipped?: boolean;
  /** «Надето»: the small tag over the preview of the equipped item */
  equippedLabel?: string;
};

export const CosmeticTile = ({ n, title, price, preview, action, equipped = false, equippedLabel }: CosmeticTileProps) => (
  <article
    className={cn(
      "flex flex-col overflow-hidden rounded-[14px] border bg-surface",
      equipped ? "border-brand/60" : "border-ink/9",
    )}
  >
    <div className="relative grid h-[140px] place-items-center overflow-hidden bg-surface-2 px-2">
      {preview}
      <span className="num absolute top-2.5 left-2.5 grid h-6 min-w-6 place-items-center rounded-full bg-ground/80 px-1.5 text-xs font-bold">
        {n}
      </span>
      {equipped && equippedLabel && (
        <span className="absolute top-2.5 right-2.5 rounded-full bg-brand px-2 py-0.5 text-xs-plus font-semibold text-brand-foreground">
          {equippedLabel}
        </span>
      )}
    </div>
    <div className="flex flex-1 flex-col gap-1 px-3 pt-3 pb-3">
      <h3 className="text-13 leading-snug font-semibold">{title}</h3>
      <span className="num inline-flex items-center gap-1.5 text-13 text-muted-foreground">
        <Coin className="size-3.5" />
        {price}
      </span>
      {/* the action may be long («Сначала «Морская звезда»»): it takes the row and wraps */}
      <div className="mt-auto pt-2 *:h-auto *:min-h-[34px] *:w-full *:py-1.5 *:text-center *:whitespace-normal">{action}</div>
    </div>
  </article>
);
