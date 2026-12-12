"use client";
// web/src/features/equip-cosmetic/ui/equip-button.tsx — «Надеть» / «Снять» for an owned cosmetic.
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
    <button
      type="button"
      disabled={equip.isPending}
      onClick={guard(() => equip.mutate({ slot, itemId: equipped ? null : itemId }))}
      className={pill({ tone: equipped ? "ghost" : "active", size: "sm" })}
    >
      {equipped ? t("unequip") : t("equip")}
    </button>
  );
};
