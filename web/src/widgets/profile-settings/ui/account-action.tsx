"use client";

import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { cn } from "@/lib/utils";
import { TelegramLoginButton, type LinkProvider, type TelegramWidgetUser } from "@/features/link-accounts";
import type { AccountKind } from "../lib/account-rows";

type AccountActionProps = {
  kind: AccountKind;
  linked: boolean;
  telegramBot: string | null;
  /** /api/link/x/start?return=… — a plain link: the X consent is a full-page redirect. */
  xStartHref: string;
  disabled: boolean;
  onLinkTelegram: (user: TelegramWidgetUser) => void;
  onUnlink: (provider: LinkProvider) => void;
};

/** Right side of an account row: Google «Основной», «Отвязать», X «Привязать» or the Telegram widget. */
export const AccountAction = ({ kind, linked, telegramBot, xStartHref, disabled, onLinkTelegram, onUnlink }: AccountActionProps) => {
  const t = useTranslations("me.accounts");
  if (kind === "google") {
    return (
      <span className="inline-flex h-7 shrink-0 items-center rounded-full border border-line px-3 text-xs font-semibold text-muted-foreground">
        {t("primary")}
      </span>
    );
  }
  if (linked) {
    return (
      <button type="button" className={pill({ tone: "ghost", size: "sm" })} disabled={disabled} onClick={() => onUnlink(kind)}>
        {t("unlink")}
      </button>
    );
  }
  if (kind === "x") {
    return (
      <a href={xStartHref} className={cn(pill({ tone: "solid", size: "sm" }), disabled && "pointer-events-none opacity-50")}>
        {t("link")}
      </a>
    );
  }
  return telegramBot ? <TelegramLoginButton bot={telegramBot} onAuth={onLinkTelegram} size="medium" className="shrink-0" /> : null;
};
