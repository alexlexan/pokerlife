// web/src/features/equip-cosmetic/model/use-equip.ts — POST /me/shop/equip (optimistic: my shop's «equipped»,
// rolled back when the request fails).
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { EQUIPPED_FIELD, MY_SHOP_KEY } from "@/entities/shop";
import { MY_PROFILE_KEY } from "@/entities/viewer";
import type { EquipBody, MyShop } from "@/types/api";

export const useEquip = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: EquipBody) =>
      apiFetchWithError<{ ok: true }>("/me/shop/equip", token, { method: "POST", body: JSON.stringify(body) }),
    onMutate: async (body) => {
      // a refetch in flight would overwrite the optimistic value
      await qc.cancelQueries({ queryKey: MY_SHOP_KEY });
      const prev = qc.getQueryData<MyShop>(MY_SHOP_KEY);
      qc.setQueryData<MyShop>(MY_SHOP_KEY, (old) =>
        old ? { ...old, equipped: { ...old.equipped, [EQUIPPED_FIELD[body.slot]]: body.itemId } } : old,
      );
      return { prev };
    },
    onError: (_e, _body, ctx) => {
      if (ctx?.prev) qc.setQueryData(MY_SHOP_KEY, ctx.prev);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: MY_SHOP_KEY });
      void qc.invalidateQueries({ queryKey: MY_PROFILE_KEY });
    },
  });
};
