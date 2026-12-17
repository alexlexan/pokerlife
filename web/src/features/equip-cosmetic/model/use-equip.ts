// web/src/features/equip-cosmetic/model/use-equip.ts — POST /me/shop/equip (optimistic: my shop's «equipped» and my
// profile's look, both rolled back when the request fails; then every list showing my face refetches).
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { track } from "@/shared/lib/analytics";
import { EQUIPPED_FIELD, MY_SHOP_KEY } from "@/entities/shop";
import { MY_PROFILE_KEY } from "@/entities/user";
import type { EquipBody, MyProfile, MyShop } from "@/types/api";

const FACE_QUERIES = new Set<unknown>(["comments", "leaderboard", "market"]);
const isMyLook = (key: readonly unknown[]) => key[0] === "me" && (key[1] === "profile" || key[1] === "shop");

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
    onSuccess: (_r, body) => {
      if (body.itemId) track("equip_item", { item_id: body.itemId, slot: body.slot });
    },
    onSettled: () => {
      // my face is server data in exactly these: ["comments", postId], ["leaderboard"], ["market", slug] (recent
      // stakes), ["me", "profile"] and ["me", "shop"]; only active ones refetch, the rest go stale
      void qc.invalidateQueries({ predicate: (q) => FACE_QUERIES.has(q.queryKey[0]) || isMyLook(q.queryKey) });
    },
  });
};
