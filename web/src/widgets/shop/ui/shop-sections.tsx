"use client";
// web/src/widgets/shop/ui/shop-sections.tsx — Турниры, Мерч and Профиль: the catalog cards with their buy buttons.
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatNumber } from "@/lib/format";
import { byCategory, featuredProfile, itemTitle, ladderBlocker, prizeLocked } from "@/entities/shop";
import { lookKind } from "@/entities/cosmetic";
import { BuyButton } from "@/features/buy-item";
import type { MyShop, ShopItem } from "@/types/api";
import { CARD_ROW } from "./shop-card";
import { RewardCard } from "./reward-card";
import { ProfileCard } from "./profile-card";
import { SectionHead } from "./section-head";

export type ShopSectionsProps = {
  items: readonly ShopItem[];
  balance: number | null;
  /** signed in, balance not known yet: buy buttons stay disabled */
  balanceUnknown: boolean;
  /** MyShop.prizeBlocks; undefined for a guest */
  prizeBlocks: MyShop["prizeBlocks"] | undefined;
  owned: ReadonlySet<string>;
  viewer: { avatarUrl: string | null; nickname: string };
  onBuy: (item: ShopItem) => void;
};

export const ShopSections = ({ items, balance, balanceUnknown, prizeBlocks, owned, viewer, onBuy }: ShopSectionsProps) => {
  const t = useTranslations("shop");
  const locale = useLocale();
  const format = useFormatter();
  const groups = byCategory(items);
  const price = (i: ShopItem) => formatNumber(format, i.price);

  const lockedBy = (item: ShopItem) => {
    const prev = ladderBlocker(item, items, owned);
    return prev ? itemTitle(prev, locale) : null;
  };
  const action = (item: ShopItem) => (
    <BuyButton
      item={item}
      balance={balance}
      balanceUnknown={balanceUnknown}
      prizeBlocked={prizeLocked(item, prizeBlocks)}
      owned={owned.has(item.id)}
      lockedBy={lockedBy(item)}
      onBuy={onBuy}
    />
  );
  const reward = (item: ShopItem, sub: string) => (
    <RewardCard
      key={item.id}
      kind={item.category === "TOURNEY" ? "ticket" : "merch"}
      usd={item.usd}
      title={itemTitle(item, locale)}
      sub={sub}
      price={price(item)}
      stock={item.stock != null && !item.soon ? t("card.left", { left: item.left ?? 0, stock: item.stock }) : null}
      soon={item.soon}
      ticketLabel={t("card.ticketLabel")}
      ticketSub={t("card.ticketSub")}
      soonLabel={t("card.soon")}
      action={action(item)}
    />
  );

  return (
    <>
      <section id="shop-tourney" className="mt-6 scroll-mt-24">
        <SectionHead title={t("sections.tourney")} note={t("sections.tourneyNote")} />
        <div className={CARD_ROW}>{groups.TOURNEY.map((i) => reward(i, t("card.tourneySub")))}</div>
      </section>
      <section id="shop-merch" className="mt-10 scroll-mt-24">
        <SectionHead title={t("sections.merch")} note={t("sections.merchNote")} />
        <div className={CARD_ROW}>
          {groups.MERCH.map((i) => reward(i, t.has(`itemSub.${i.id}`) ? t(`itemSub.${i.id}`) : ""))}
        </div>
      </section>
      <section id="shop-profile" className="mt-10 scroll-mt-24">
        <SectionHead
          title={t("sections.profile")}
          note={t("sections.profileNote")}
          right={
            <Link href="/shop/profile" className="shrink-0 text-13 font-semibold text-brand-text hover:underline">
              {t("sections.profileAll", { n: groups.PROFILE.length })}
            </Link>
          }
        />
        <div className={CARD_ROW}>
          {featuredProfile(items).map((i) => {
            const kind = lookKind(i.id) ?? i.slot;
            return (
              <ProfileCard
                key={i.id}
                id={i.id}
                kindLabel={kind ? t(`kinds.${kind}`) : ""}
                title={itemTitle(i, locale)}
                sub={t.has(`itemSub.${i.id}`) ? t(`itemSub.${i.id}`) : ""}
                price={price(i)}
                avatarUrl={viewer.avatarUrl}
                nickname={viewer.nickname}
                action={action(i)}
              />
            );
          })}
        </div>
      </section>
    </>
  );
};
