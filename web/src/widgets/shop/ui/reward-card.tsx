// web/src/widgets/shop/ui/reward-card.tsx — a ticket or merch card (design RewardCard).
import type { CSSProperties, ReactNode } from "react";
import { Shirt } from "lucide-react";
import { ShopCard } from "./shop-card";

// The pink ticket: brand → amber, two round notches on the sides.
const TICKET: CSSProperties = {
  backgroundImage: "linear-gradient(135deg, var(--accent-brand), color-mix(in srgb, var(--accent-brand) 60%, var(--live)))",
  boxShadow: "0 10px 24px -10px color-mix(in srgb, var(--accent-brand) 70%, transparent)",
  WebkitMask:
    "radial-gradient(circle 9px at 0 50%, transparent 98%, #000) left / 51% 100% no-repeat, radial-gradient(circle 9px at 100% 50%, transparent 98%, #000) right / 51% 100% no-repeat",
  mask: "radial-gradient(circle 9px at 0 50%, transparent 98%, #000) left / 51% 100% no-repeat, radial-gradient(circle 9px at 100% 50%, transparent 98%, #000) right / 51% 100% no-repeat",
};

export type RewardCardProps = {
  kind: "ticket" | "merch";
  usd?: number | null;
  title: string;
  sub: string;
  price: string;
  stock?: string | null;
  soon?: boolean;
  ticketLabel: string;
  ticketSub: string;
  soonLabel: string;
  action: ReactNode;
};

export const RewardCard = ({ kind, usd, title, sub, price, stock, soon, ticketLabel, ticketSub, soonLabel, action }: RewardCardProps) => (
  <ShopCard
    title={title}
    sub={sub}
    price={price}
    corner={stock}
    action={action}
    art={
      <>
        {kind === "ticket" ? (
          <div
            className="mt-3.5 flex h-[90px] w-[170px] max-w-[80%] -rotate-4 flex-col items-center justify-center rounded-xl text-white"
            style={TICKET}
          >
            <span className="text-[9px] font-bold tracking-[0.16em] uppercase opacity-75">{ticketLabel}</span>
            <b className="my-1 font-display text-4xl leading-none tracking-[-0.03em]">${usd}</b>
            <span className="text-[10px] font-semibold opacity-75">{ticketSub}</span>
          </div>
        ) : (
          <Shirt aria-hidden className={soon ? "size-20 scale-115 text-ink opacity-55 blur-[9px]" : "size-20 text-ink"} />
        )}
        {soon && (
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink/18 bg-ground/70 px-4.5 py-2 font-display text-13 tracking-[0.06em] uppercase backdrop-blur">
            {soonLabel}
          </span>
        )}
      </>
    }
  />
);
