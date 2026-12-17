// web/src/features/buy-item/model/use-buy-item.ts — POST /me/shop/buy; refreshes balance, my shop and stock.
// The result goes into the caches at once (a bought cosmetic shows «Куплено» before the refetch).
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { track } from "@/shared/lib/analytics";
import { MY_POINTS_HISTORY_KEY, MY_POINTS_KEY } from "@/entities/points";
import { MY_SHOP_KEY, SHOP_KEY } from "@/entities/shop";
import type { BuyBody, BuyResult, MyPoints, MyShop } from "@/types/api";

export const useBuyItem = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: BuyBody) =>
      apiFetchWithError<BuyResult>("/me/shop/buy", token, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (r, body) => {
      const before = qc.getQueryData<MyPoints>(MY_POINTS_KEY)?.points;
      track("spend_virtual_currency", {
        item_name: body.itemId,
        virtual_currency_name: "points",
        ...(before !== undefined && before > r.points ? { value: before - r.points } : {}),
      });
      qc.setQueryData<MyPoints>(MY_POINTS_KEY, (old) => (old ? { ...old, points: r.points } : old));
      qc.setQueryData<MyShop>(MY_SHOP_KEY, (old) =>
        old && (r.kind === "cosmetic" ? { ...old, points: r.points, owned: [...old.owned, r.itemId] } : { ...old, points: r.points }),
      );
      void qc.invalidateQueries({ queryKey: MY_SHOP_KEY });
      void qc.invalidateQueries({ queryKey: SHOP_KEY });
      void qc.invalidateQueries({ queryKey: MY_POINTS_HISTORY_KEY });
    },
    onError: () => {
      void qc.invalidateQueries({ queryKey: MY_POINTS_KEY });
      void qc.invalidateQueries({ queryKey: MY_SHOP_KEY });
      void qc.invalidateQueries({ queryKey: SHOP_KEY });
    },
  });
};
