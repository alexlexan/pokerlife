// web/src/widgets/shop/ui/shop-card.tsx — the shell every shop card shares (design RewardCard / ProfileCard):
// art on top (pink glow), title, sub, price with a coin and an action slot.
import type { ReactNode } from "react";
import { Coin } from "@/entities/points";

const ART_GLOW = {
  backgroundImage: "radial-gradient(180px 120px at 30% 0%, color-mix(in srgb, var(--accent-brand) 26%, transparent), transparent 70%)",
};

/** Mobile: a card in a horizontal scroll row; md and up: a grid of cards ≥ ~280px wide (2 → 3 → 4 columns). */
export const CARD_ROW =
  "no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:px-0 lg:grid-cols-3 xl:grid-cols-4";

export type ShopCardProps = {
  art: ReactNode;
  /** Badge over the art, top-left (cosmetic kind). */
  tag?: string;
  /** Badge over the art, top-right (stock). */
  corner?: string | null;
  title: string;
  sub: string;
  price: string;
  action: ReactNode;
  /** Whole-card link (rendered under the action). */
  overlay?: ReactNode;
};

export const ShopCard = ({ art, tag, corner, title, sub, price, action, overlay }: ShopCardProps) => (
  <article className="relative flex w-[78%] shrink-0 snap-start sm:w-[46%] flex-col overflow-hidden rounded-[20px] border border-ink/9 bg-surface md:w-auto">
    {overlay}
    <div className="relative grid h-[150px] place-items-center overflow-hidden bg-surface-2 px-3" style={ART_GLOW}>
      {art}
      {tag && <span className="absolute top-2.5 left-2.5 rounded-full bg-ground/70 px-2 py-0.5 text-xs-plus font-semibold">{tag}</span>}
      {corner && <span className="absolute top-2.5 right-2.5 rounded-full bg-ground/70 px-2 py-0.5 text-xs-plus font-semibold">{corner}</span>}
    </div>
    <div className="flex flex-1 flex-col gap-1.5 px-4 pt-3.5 pb-4">
      <h3 className="font-display text-base leading-tight tracking-[-0.02em] break-words">{title}</h3>
      <p className="min-h-[35px] text-[12.5px] leading-snug text-muted-foreground">{sub}</p>
      {/* a long state («Сначала …») drops under the price instead of being cut off */}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
        <span className="num inline-flex items-center gap-1.5 text-15">
          <Coin />
          {price}
        </span>
        <div className="relative z-10 ml-auto">{action}</div>
      </div>
    </div>
  </article>
);
