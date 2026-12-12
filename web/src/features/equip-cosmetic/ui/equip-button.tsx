"use client";
// web/src/features/equip-cosmetic/ui/equip-button.tsx — «Надеть» / «Снять» for an owned cosmetic; a short note when it fails.
import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { useAuthGuard } from "@/shared/api";
import type { EquipBody } from "@/types/api";
import { useEquip } from "../model/use-equip";

export type EquipButtonProps = { itemId: string; slot: EquipBody["slot"]; equipped: boolean };

export const EquipButton = ({ itemId, slot, equipped }: EquipButtonProps) => {
  const t = useTranslations("shop.card");
  const guard = useAuthGuard();
  const equip = useEquip();
  return (
    <>
      <button
        type="button"
        disabled={equip.isPending}
        onClick={guard(() => equip.mutate({ slot, itemId: equipped ? null : itemId }))}
        className={pill({ tone: equipped ? "ghost" : "active", size: "sm" })}
      >
        {equipped ? t("unequip") : t("equip")}
      </button>
      {equip.isError && (
        // the catalog tile stretches its action's children: this note keeps its own size
        <span role="alert" className="mt-1 block min-h-0! py-0! text-xs text-brand-text">
          {t("equipError")}
        </span>
      )}
    </>
  );
};
