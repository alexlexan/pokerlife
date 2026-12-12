"use client";

import { useQuery } from "@tanstack/react-query";
import { useAccessToken } from "@/shared/api";
import { myShopQuery, shopQuery } from "./queries";

export const useShop = () => useQuery(shopQuery());

/** Waits for the session: disabled for a guest. */
export const useMyShop = () => useQuery(myShopQuery(useAccessToken()));
