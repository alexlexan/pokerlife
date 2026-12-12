"use client";
// web/src/widgets/profile-settings/ui/appearance-card.tsx — «Внешний вид» on /me: put on / take off the owned frame,
// nick colour and «Океан» badge.
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Tile } from "@/components/ui/tile";
import { pill } from "@/components/ui/pill";
import { useEquip } from "@/features/equip-cosmetic";
import { EQUIPPED_FIELD, itemTitle, useMyShop, useShop } from "@/entities/shop";
import { useMyProfile } from "@/entities/user";
import type { EquipBody } from "@/types/api";
import { AppearanceChip } from "./appearance-chip";

const SLOTS: { slot: EquipBody["slot"]; label: "frame" | "nick" | "badge" }[] = [
  { slot: "FRAME", label: "frame" },
  { slot: "NICK", label: "nick" },
  { slot: "BADGE", label: "badge" },
];

const SHOP_HREF = "/shop/profile";

export const AppearanceCard = () => {
  const t = useTranslations("me.appearance");
  const locale = useLocale();
  const { data: shop } = useShop();
  const { data: mine } = useMyShop();
  const { data: profile } = useMyProfile();
  const equip = useEquip();
  if (!shop || !mine) return null;
  const owned = new Set(mine.owned);
  const nickname = profile?.name ?? "";

  return (
    <Tile className="p-5 md:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-xl font-bold tracking-tight">{t("title")}</h2>
        <Link href={SHOP_HREF} className="text-sm font-semibold text-brand hover:opacity-80">
          {t("all")}
        </Link>
      </div>
      <div className="mt-5 flex flex-col gap-5">
        {SLOTS.map(({ slot, label }) => {
          const items = shop.items.filter((i) => i.slot === slot && owned.has(i.id));
          const worn = mine.equipped[EQUIPPED_FIELD[slot]];
          const headingId = `appearance-${label}`;
          return (
            <section key={slot} aria-labelledby={headingId}>
              <div className="flex min-h-[34px] items-center justify-between gap-3">
                <h3 id={headingId} className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                  {t(label)}
                </h3>
                {worn && (
                  <button
                    type="button"
                    disabled={equip.isPending}
                    onClick={() => equip.mutate({ slot, itemId: null })}
                    className={pill({ tone: "ghost", size: "sm" })}
                  >
                    {t("takeOff")}
                  </button>
                )}
              </div>
              {items.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  {t.rich("none", {
                    link: (chunks) => (
                      <Link href={SHOP_HREF} className="font-semibold text-brand hover:opacity-80">
                        {chunks}
                      </Link>
                    ),
                  })}
                </p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {items.map((item) => {
                    const on = worn === item.id;
                    return (
                      <AppearanceChip
                        key={item.id}
                        itemId={item.id}
                        slot={slot}
                        title={itemTitle(item, locale)}
                        equipped={on}
                        disabled={equip.isPending}
                        avatarUrl={profile?.image ?? null}
                        nickname={nickname}
                        // a pressed chip toggles off, like «Снять»
                        onClick={() => equip.mutate({ slot, itemId: on ? null : item.id })}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
      {equip.isError && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {t("error")}
        </p>
      )}
    </Tile>
  );
};
