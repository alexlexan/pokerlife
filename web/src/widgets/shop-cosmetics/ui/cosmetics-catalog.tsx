"use client";
// web/src/widgets/shop-cosmetics/ui/cosmetics-catalog.tsx — /shop/profile: all 34 cosmetics (design vSeHaMmtJP).
// Public: a guest sees the previews with an example nick; buying and equipping ask to sign in.
import { useState } from "react";
import { useSession } from "next-auth/react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatNumber } from "@/lib/format";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { EQUIPPED_FIELD, itemTitle, ladderBlocker, useMyShop, useShop } from "@/entities/shop";
import { useMyPoints } from "@/entities/points";
import { useMyProfile } from "@/entities/viewer";
import { CosmeticPreview, PREVIEW_NICK } from "@/entities/cosmetic";
import { BuyButton, BuyDialog } from "@/features/buy-item";
import { EquipButton } from "@/features/equip-cosmetic";
import type { ShopItem } from "@/types/api";
import { CosmeticTile } from "./cosmetic-tile";

type Slot = NonNullable<ShopItem["slot"]>;

const SECTIONS: { slot: Slot; title: string; note?: string; grid: string }[] = [
  { slot: "FRAME", title: "frames", grid: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" },
  { slot: "NICK", title: "nicks", note: "nicksNote", grid: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" },
  { slot: "BADGE", title: "ocean", note: "oceanNote", grid: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" },
];

export const CosmeticsCatalog = () => {
  const t = useTranslations("shop");
  const locale = useLocale();
  const format = useFormatter();
  const { status } = useSession();
  const shop = useShop();
  const { data: me } = useMyShop();
  const { data: points } = useMyPoints();
  const { data: profile } = useMyProfile();
  const [buying, setBuying] = useState<ShopItem | null>(null);

  const items = (shop.data?.items ?? []).filter((i) => i.category === "PROFILE");
  const balance = points?.points ?? me?.points ?? null;
  // signed in (or the session is loading) but no balance yet / it failed: no live «Обменять»
  const balanceUnknown = status !== "unauthenticated" && balance == null;
  const owned = new Set(me?.owned ?? []);
  const avatarUrl = profile?.image ?? null;
  const nickname = profile?.nickname ?? profile?.name ?? PREVIEW_NICK;

  const tile = (item: ShopItem, n: number, slot: Slot) => {
    const isOwned = owned.has(item.id);
    const equipped = me?.equipped[EQUIPPED_FIELD[slot]] === item.id;
    const prev = ladderBlocker(item, items, owned);
    return (
      <CosmeticTile
        key={item.id}
        n={n}
        title={itemTitle(item, locale)}
        price={formatNumber(format, item.price)}
        equipped={equipped}
        equippedLabel={t("card.equipped")}
        preview={<CosmeticPreview id={item.id} avatarUrl={avatarUrl} nickname={nickname} size="tile" />}
        action={
          isOwned ? (
            <EquipButton itemId={item.id} slot={slot} equipped={equipped} />
          ) : (
            <BuyButton
              item={item}
              balance={balance}
              balanceUnknown={balanceUnknown}
              owned={false}
              lockedBy={prev ? itemTitle(prev, locale) : null}
              onBuy={setBuying}
            />
          )
        }
      />
    );
  };

  let n = 0;
  return (
    <div className={`${PAGE} pt-6 pb-16 md:pt-11`}>
      <Link href="/shop" className="text-13 font-semibold text-brand-text hover:underline">
        {t("catalog.back")}
      </Link>
      <h1 className="mt-3 text-[34px] leading-none md:text-[52px]">{t("catalog.title")}</h1>
      <p className="mt-3 max-w-[640px] text-15 leading-relaxed text-muted-foreground">{t("catalog.lead")}</p>

      {shop.data ? (
        SECTIONS.map(({ slot, title, note, grid }) => (
          <section key={slot} className="mt-10">
            <div className="mb-3.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="font-display text-xl tracking-[-0.02em] md:text-[22px]">{t(`catalog.${title}`)}</h2>
              {note && <p className="text-13 text-muted-foreground">{t(`catalog.${note}`)}</p>}
            </div>
            <div className={cn("grid gap-x-3 gap-y-3 md:gap-x-4 md:gap-y-4", grid)}>
              {items.filter((i) => i.slot === slot).map((i) => tile(i, ++n, slot))}
            </div>
            {slot === "BADGE" && <p className="mt-4 text-xs text-muted-foreground">{t("catalog.credit")}</p>}
          </section>
        ))
      ) : shop.isError ? (
        <p role="status" className="mt-10 rounded-[20px] border border-ink/9 bg-surface p-6 text-15 text-muted-foreground">
          {t("loadError")}
        </p>
      ) : (
        <div aria-hidden className="mt-10 h-[480px] animate-pulse rounded-[20px] bg-surface" />
      )}

      <BuyDialog item={buying} balance={balance} onClose={() => setBuying(null)} />
    </div>
  );
};
