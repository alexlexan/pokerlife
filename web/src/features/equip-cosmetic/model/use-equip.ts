// web/src/features/equip-cosmetic/model/use-equip.ts — POST /me/shop/equip (optimistic: my shop's «equipped» and my
// profile's look, both rolled back when the request fails; then every list showing my face refetches).
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { EQUIPPED_FIELD, MY_SHOP_KEY } from "@/entities/shop";
import { MY_PROFILE_KEY } from "@/entities/user";
import type { EquipBody, MyProfile, MyShop } from "@/types/api";

export const useEquip = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: EquipBody) =>
      apiFetchWithError<{ ok: true }>("/me/shop/equip", token, { method: "POST", body: JSON.stringify(body) }),
    onMutate: async (body) => {
      // a refetch in flight would overwrite the optimistic value
      await Promise.all([qc.cancelQueries({ queryKey: MY_SHOP_KEY }), qc.cancelQueries({ queryKey: MY_PROFILE_KEY })]);
      const prevShop = qc.getQueryData<MyShop>(MY_SHOP_KEY);
      const prevProfile = qc.getQueryData<MyProfile>(MY_PROFILE_KEY);
      const field = EQUIPPED_FIELD[body.slot];
      qc.setQueryData<MyShop>(MY_SHOP_KEY, (old) =>
        old ? { ...old, equipped: { ...old.equipped, [field]: body.itemId } } : old,
      );
      // the header / menu avatar and the comment input draw the viewer from the profile
      qc.setQueryData<MyProfile>(MY_PROFILE_KEY, (old) =>
        old ? { ...old, look: { ...old.look, [field]: body.itemId } } : old,
      );
      return { prevShop, prevProfile };
    },
    onError: (_e, _body, ctx) => {
      if (ctx?.prevShop) qc.setQueryData(MY_SHOP_KEY, ctx.prevShop);
      if (ctx?.prevProfile) qc.setQueryData(MY_PROFILE_KEY, ctx.prevProfile);
    },
    onSettled: () => {
      // my face in comments / leaderboard / stakes is server data; of the "me" queries only profile and shop carry it
      // deliberate: only active queries refetch, the rest go stale
      void qc.invalidateQueries({
        predicate: (q) => q.queryKey[0] !== "me" || q.queryKey[1] === "profile" || q.queryKey[1] === "shop",
      });
    },
  });
};
