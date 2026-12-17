"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { track } from "@/shared/lib/analytics";
import type { AccountsDto } from "@/types/api";
import type { LinkProvider } from "../lib/account-error";
import type { TelegramWidgetUser } from "./telegram-user";

export const ACCOUNTS_KEY = ["me", "accounts"] as const;

/** The «Аккаунты» card: linked Google / Telegram / X (GET /me/accounts); disabled for a guest. */
export const useAccounts = () => {
  const token = useAccessToken();
  return useQuery({
    queryKey: ACCOUNTS_KEY,
    queryFn: () => apiFetchWithError<AccountsDto>("/me/accounts", token, { cache: "no-store" }),
    enabled: !!token,
  });
};

/** Links the Telegram account the widget returned (POST /me/accounts/telegram; the API checks the signature). */
export const useLinkTelegram = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (user: TelegramWidgetUser) =>
      apiFetchWithError<AccountsDto>("/me/accounts/telegram", token, { method: "POST", body: JSON.stringify(user) }),
    onSuccess: (dto) => {
      qc.setQueryData(ACCOUNTS_KEY, dto);
      track("link_account", { provider: "telegram" });
    },
  });
};

/** Unlinks Telegram or X (DELETE /me/accounts/:provider). */
export const useUnlink = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (provider: LinkProvider) =>
      apiFetchWithError<AccountsDto>(`/me/accounts/${provider}`, token, { method: "DELETE" }),
    onSuccess: (dto) => qc.setQueryData(ACCOUNTS_KEY, dto),
  });
};
