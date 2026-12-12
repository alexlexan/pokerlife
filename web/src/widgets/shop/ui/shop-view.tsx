"use client";
// web/src/widgets/shop/ui/shop-view.tsx — the /shop page body (design arHZBVq5K_ desktop / 9U6cHfv3WT mobile).
// Public: a guest sees prices and stock; buying asks to sign in (BuyButton). The catalog may fail: a quiet note then.
import { useState } from "react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { PAGE } from "@/lib/ui";
import { ticketProgress, tooNewForPrizes, useMyShop, useShop } from "@/entities/shop";
import { useMyPoints } from "@/entities/points";
import { useMyProfile } from "@/entities/viewer";
import { PREVIEW_NICK } from "@/entities/cosmetic";
import { BuyDialog } from "@/features/buy-item";
import type { ShopItem } from "@/types/api";
import { BalanceTile } from "./balance-tile";
import { EarnTiles } from "./earn-tiles";
import { ShopTabs } from "./shop-tabs";
import { ShopSections } from "./shop-sections";
import { SubsTeaser } from "./subs-teaser";
import { MyOrders } from "./my-orders";

export const ShopView = () => {
  const t = useTranslations("shop");
  const { status } = useSession();
  const shop = useShop();
  const { data: me, isLoading: meLoading } = useMyShop();
  const { data: points, isLoading: pointsLoading } = useMyPoints();
  const { data: profile } = useMyProfile();
  const [buying, setBuying] = useState<ShopItem | null>(null);

  const items = shop.data?.items ?? [];
  const balance = points?.points ?? me?.points ?? null;
  // signed in (or the session is loading) but no balance yet / it failed: no live «Обменять»
  const balanceUnknown = status !== "unauthenticated" && balance == null;
  const owned = new Set(me?.owned ?? []);
  const orders = me?.orders ?? [];
  const viewer = { avatarUrl: profile?.image ?? null, nickname: profile?.nickname ?? profile?.name ?? PREVIEW_NICK };

  return (
    <div className={`${PAGE} pt-6 pb-16 md:pt-11`}>
      <header className="grid gap-5 md:grid-cols-[1fr_380px] md:items-end md:gap-10">
        <div>
          <p className="eyebrow">{t("eyebrow")}</p>
          <h1 className="mt-2 text-[40px] leading-none md:mt-3 md:text-[64px]">{t("title")}</h1>
          <p className="mt-4 hidden max-w-[600px] text-15 leading-relaxed text-muted-foreground md:block">{t("lead")}</p>
        </div>
        <BalanceTile
          balance={balance}
          loading={status === "loading" || meLoading || pointsLoading}
          guest={status === "unauthenticated"}
          progress={balance != null ? ticketProgress(items, balance) : null}
          prizeBlocked={tooNewForPrizes(me?.prizeBlocks)}
        />
      </header>

      <EarnTiles />

      {shop.data ? (
        <>
          <ShopTabs
            counts={{ all: items.length, tourney: items.filter((i) => i.category === "TOURNEY").length, profile: items.filter((i) => i.category === "PROFILE").length }}
            ordersCount={orders.length}
          />
          <ShopSections
            items={items}
            balance={balance}
            balanceUnknown={balanceUnknown}
            prizeBlocks={me?.prizeBlocks}
            owned={owned}
            viewer={viewer}
            onBuy={setBuying}
          />
        </>
      ) : shop.isError ? (
        <p role="status" className="mt-10 rounded-[20px] border border-ink/9 bg-surface p-6 text-15 text-muted-foreground">
          {t("loadError")}
        </p>
      ) : (
        <div aria-hidden className="mt-10 h-[360px] animate-pulse rounded-[20px] bg-surface" />
      )}

      <SubsTeaser />
      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">{t("rules")}</p>
      {orders.length > 0 && <MyOrders orders={orders} items={items} />}

      <BuyDialog item={buying} balance={balance} onClose={() => setBuying(null)} />
    </div>
  );
};
