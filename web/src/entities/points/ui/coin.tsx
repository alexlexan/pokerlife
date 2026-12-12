// web/src/entities/points/ui/coin.tsx — the points coin next to a price or a balance (design shop / catalog).
import { cn } from "@/lib/utils";

export type CoinProps = { className?: string };

export const Coin = ({ className }: CoinProps) => (
  <span aria-hidden className={cn("inline-block size-4 shrink-0 rounded-full border-2 border-dashed border-ground/60 bg-live", className)} />
);
