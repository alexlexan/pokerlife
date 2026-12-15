import { accountErrorKey } from "@/features/link-accounts";
import { localePrefix } from "@/i18n/paths";
import type { AccountsDto } from "@/types/api";

export type AccountKind = "google" | "telegram" | "x";
export type AccountRowState = { kind: AccountKind; linked: boolean; handle: string | null };
export type AccountsConfig = { telegramBotId: string | null; xEnabled: boolean };

const at = (username: string | null) => (username ? `@${username}` : null);

/**
 * Rows of the «Аккаунты» card. Google shows only when it is the account's sign-in (it can't be added or unlinked
 * here). An unconfigured provider hides its row unless it is linked: a linked account can still be unlinked.
 */
export const accountRows = (a: AccountsDto, config: AccountsConfig): AccountRowState[] => {
  const rows: AccountRowState[] = [];
  if (a.google) rows.push({ kind: "google", linked: true, handle: a.google.email });
  if (a.telegram) rows.push({ kind: "telegram", linked: true, handle: at(a.telegram.username) ?? a.telegram.name });
  else if (config.telegramBotId) rows.push({ kind: "telegram", linked: false, handle: null });
  if (a.x) rows.push({ kind: "x", linked: true, handle: at(a.x.username) });
  else if (config.xEnabled) rows.push({ kind: "x", linked: false, handle: null });
  return rows;
};

export type Notice = { tone: "ok" | "error"; key: string };

/** The notice after the X callback (/api/link/x/callback): `?linked=x` or `?link_error=<code>`. */
export const linkNotice = (params: URLSearchParams): Notice | null => {
  if (params.get("linked") === "x") return { tone: "ok", key: "linked.x" };
  const error = params.get("link_error");
  return error ? { tone: "error", key: accountErrorKey(error, "x") } : null;
};

/** The URL without the callback's params, for history.replaceState; null when there were none. */
export const withoutLinkParams = (pathname: string, search: string): string | null => {
  const params = new URLSearchParams(search);
  if (!params.has("linked") && !params.has("link_error")) return null;
  params.delete("linked");
  params.delete("link_error");
  const rest = params.toString();
  return rest ? `${pathname}?${rest}` : pathname;
};

/** /me in the locale (the default one has no prefix): where the X callback returns. */
export const mePath = (locale: string) => `${localePrefix(locale)}/me`;
