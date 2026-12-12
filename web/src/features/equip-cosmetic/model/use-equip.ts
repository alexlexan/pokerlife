// web/src/features/equip-cosmetic/model/use-equip.ts — POST /me/shop/equip (optimistic: my shop's «equipped»).
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { MY_SHOP_KEY } from "@/entities/shop";
import { MY_PROFILE_KEY } from "@/entities/viewer";
import type { EquipBody, MyShop } from "@/types/api";

const FIELD = { FRAME: "frame", NICK: "nick", BADGE: "badge" } as const;

export const useEquip = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: EquipBody) =>
      apiFetchWithError<{ ok: true }>("/me/shop/equip", token, { method: "POST", body: JSON.stringify(body) }),
    onMutate: (body) => {
      qc.setQueryData<MyShop>(MY_SHOP_KEY, (old) =>
        old ? { ...old, equipped: { ...old.equipped, [FIELD[body.slot]]: body.itemId } } : old,
      );
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: MY_SHOP_KEY });
      void qc.invalidateQueries({ queryKey: MY_PROFILE_KEY });
    },
  });
};
