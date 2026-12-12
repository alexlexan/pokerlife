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

// Four rows — preview, title, price, action — on the catalog grid's subgrid (row-span-4), so a long title or a wrapped
// action in one tile keeps the price and the button of every tile in that row on one line.
export const CosmeticTile = ({ n, title, price, preview, action, equipped = false, equippedLabel }: CosmeticTileProps) => (
  <article
    className={cn(
      "row-span-4 grid grid-rows-subgrid gap-y-0 overflow-hidden rounded-[14px] border bg-surface",
      equipped ? "border-brand/60" : "border-ink/9",
    )}
  >
    <div className="relative grid h-[150px] place-items-center overflow-hidden bg-surface-2 px-3 sm:h-[170px]">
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
    <h3 className="px-3 pt-3 text-sm leading-snug font-semibold text-balance break-words sm:px-3.5">{title}</h3>
    <span className="num inline-flex items-center gap-1.5 px-3 pt-1.5 text-sm text-muted-foreground sm:px-3.5">
      <Coin className="size-3.5" />
      {price}
    </span>
    {/* the action may be long («Сначала «Морская звезда»»): it takes the row and wraps */}
    <div className="px-3 pt-2.5 pb-3 *:h-auto *:min-h-[34px] *:w-full *:py-1.5 *:text-center *:whitespace-normal sm:px-3.5 sm:pb-3.5">
      {action}
    </div>
  </article>
);
