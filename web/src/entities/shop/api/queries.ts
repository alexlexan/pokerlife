// web/src/entities/shop/api/queries.ts — GET /shop (public; also prefetched on the server) and GET /me/shop.
import { queryOptions } from "@tanstack/react-query";
import { apiFetch, apiFetchWithError } from "@/lib/api";
import type { MyShop, Shop } from "@/types/api";

export const SHOP_KEY = ["shop"] as const;
export const MY_SHOP_KEY = ["me", "shop"] as const;

/** The catalog with this month's stock. The server passes `init`; the key never depends on it. */
export const shopQuery = (init?: RequestInit) =>
  queryOptions({ queryKey: SHOP_KEY, queryFn: () => apiFetch<Shop>("/shop", init), staleTime: 60 * 1000 });

/** The signed-in user's balance, owned/equipped cosmetics, prize blocks and orders. */
export const myShopQuery = (token: string | undefined) =>
  queryOptions({
    queryKey: MY_SHOP_KEY,
    queryFn: () => apiFetchWithError<MyShop>("/me/shop", token, { cache: "no-store" }),
    enabled: !!token,
    staleTime: 30 * 1000,
  });
