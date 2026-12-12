// web/src/widgets/shop/ui/profile-card.tsx — a featured cosmetic on /shop; the card opens the catalog /shop/profile.
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { CosmeticPreview } from "@/entities/cosmetic";
import { ShopCard } from "./shop-card";

export type ProfileCardProps = {
  id: string;
  kindLabel: string;
  title: string;
  sub: string;
  price: string;
  avatarUrl: string | null;
  nickname: string;
  action: ReactNode;
};

export const ProfileCard = ({ id, kindLabel, title, sub, price, avatarUrl, nickname, action }: ProfileCardProps) => (
  <ShopCard
    tag={kindLabel}
    title={title}
    sub={sub}
    price={price}
    action={action}
    art={<CosmeticPreview id={id} avatarUrl={avatarUrl} nickname={nickname} />}
    overlay={
      <Link href="/shop/profile" aria-label={title} className={cn("absolute inset-0 z-[1] rounded-[20px]", FOCUS_RING)} />
    }
  />
);
