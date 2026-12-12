"use client";
// web/src/widgets/profile-settings/ui/appearance-card.tsx — «Внешний вид» on /me: put on / take off the owned frame,
// nick colour and «Океан» badge.
import { useId } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Tile } from "@/components/ui/tile";
import { useEquip } from "@/features/equip-cosmetic";
import { EQUIPPED_FIELD, useMyShop, useShop } from "@/entities/shop";
import { PREVIEW_NICK, useMyProfile } from "@/entities/user";
import type { EquipBody } from "@/types/api";
import { AppearanceSlot } from "./appearance-slot";

const SLOTS: { slot: EquipBody["slot"]; label: "frame" | "nick" | "badge" }[] = [
  { slot: "FRAME", label: "frame" },
  { slot: "NICK", label: "nick" },
  { slot: "BADGE", label: "badge" },
];

const SHOP_HREF = "/shop/profile";

export const AppearanceCard = () => {
  const t = useTranslations("me.appearance");
  const idPrefix = useId();
  const shop = useShop();
  const mine = useMyShop();
  const { data: profile } = useMyProfile();
  const equip = useEquip();
  const failed = shop.isError || mine.isError;
  const owned = new Set(mine.data?.owned);

  return (
    <Tile className="p-5 md:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-xl font-bold tracking-tight">{t("title")}</h2>
        <Link href={SHOP_HREF} className="text-sm font-semibold text-brand hover:opacity-80">
          {t("all")}
        </Link>
      </div>
      {failed && <p className="mt-4 text-sm text-muted-foreground">{t("loadError")}</p>}
      {!failed && (!shop.data || !mine.data) && (
        <div className="mt-5 h-[252px] animate-pulse rounded-2xl bg-surface-2" aria-hidden />
      )}
      {!failed && shop.data && mine.data && (
        <div className="mt-5 flex flex-col gap-5">
          {SLOTS.map(({ slot, label }) => (
            <AppearanceSlot
              key={slot}
              slot={slot}
              label={label}
              headingId={`${idPrefix}-${label}`}
              items={shop.data.items.filter((i) => i.slot === slot && owned.has(i.id))}
              worn={mine.data.equipped[EQUIPPED_FIELD[slot]]}
              pending={equip.isPending}
              avatarUrl={profile?.image ?? null}
              nickname={profile?.name || PREVIEW_NICK}
              shopHref={SHOP_HREF}
              onEquip={(body) => equip.mutate(body)}
            />
          ))}
        </div>
      )}
      {equip.isError && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {t("error")}
        </p>
      )}
    </Tile>
  );
};
