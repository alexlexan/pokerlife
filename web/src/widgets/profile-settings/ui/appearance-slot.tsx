"use client";
// web/src/widgets/profile-settings/ui/appearance-slot.tsx — one slot of «Внешний вид» (frame / nick / badge): its heading,
// «Снять» and the owned items as toggle chips. Keyboard focus survives every toggle: chips stay mounted and are only
// aria-disabled while a request runs; «Снять» disappears with the worn item, so it hands focus to the slot's heading.
import { useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { pill } from "@/components/ui/pill";
import { itemTitle } from "@/entities/shop";
import { cn } from "@/lib/utils";
import type { EquipBody, ShopItem } from "@/types/api";
import { AppearanceChip } from "./appearance-chip";

export type AppearanceSlotProps = {
  slot: EquipBody["slot"];
  label: "frame" | "nick" | "badge";
  headingId: string;
  /** Owned items of this slot. */
  items: ShopItem[];
  worn: string | null;
  pending: boolean;
  avatarUrl: string | null;
  nickname: string;
  shopHref: string;
  onEquip: (body: EquipBody) => void;
};

export const AppearanceSlot = ({
  slot, label, headingId, items, worn, pending, avatarUrl, nickname, shopHref, onEquip,
}: AppearanceSlotProps) => {
  const t = useTranslations("me.appearance");
  const locale = useLocale();
  const heading = useRef<HTMLHeadingElement>(null);
  const takeOff = () => {
    if (pending) return;
    heading.current?.focus();
    onEquip({ slot, itemId: null });
  };

  return (
    <section aria-labelledby={headingId}>
      <div className="flex min-h-[34px] items-center justify-between gap-3">
        <h3
          ref={heading}
          id={headingId}
          tabIndex={-1}
          className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase outline-none"
        >
          {t(label)}
        </h3>
        {worn && (
          <button
            type="button"
            aria-disabled={pending}
            onClick={takeOff}
            className={cn(pill({ tone: "ghost", size: "sm" }), "aria-disabled:cursor-default aria-disabled:opacity-50")}
          >
            {t("takeOff")}
          </button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {t.rich("none", {
            link: (chunks) => (
              <Link href={shopHref} className="font-semibold text-brand hover:opacity-80">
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
                pending={pending}
                avatarUrl={avatarUrl}
                nickname={nickname}
                // a pressed chip toggles off, like «Снять»; the chip stays mounted, so focus stays on it
                onClick={() => onEquip({ slot, itemId: on ? null : item.id })}
              />
            );
          })}
        </div>
      )}
    </section>
  );
};
