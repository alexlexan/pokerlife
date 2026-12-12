// Public API of the link-accounts feature: import from "@/features/link-accounts" only.
export { useAccounts, useLinkTelegram, useUnlink, ACCOUNTS_KEY } from "./model/use-accounts";
export type { TelegramWidgetUser } from "./model/telegram-user";
export { accountErrorKey, errorCode, type LinkProvider } from "./lib/account-error";
export { TelegramLoginButton } from "./ui/telegram-login-button";
export { AccountRow } from "./ui/account-row";
export { GoogleIcon, TelegramIcon, XIcon } from "./ui/account-icons";
