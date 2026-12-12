"use client";

import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { cn } from "@/lib/utils";
import type { LinkProvider } from "@/features/link-accounts";
import type { AccountKind } from "../lib/account-rows";

type AccountActionProps = {
  kind: AccountKind;
  linked: boolean;
  /** /api/link/x/start?return=… — a plain link: the X consent is a full-page redirect. */
  xStartHref: string;
  disabled: boolean;
  /** telegram-widget.js is loaded (the popup must open synchronously in the click). */
  telegramReady: boolean;
  /** Opens the Telegram popup (useTelegramLogin in the card). */
  onLinkTelegram: () => void;
  onUnlink: (provider: LinkProvider) => void;
};

/** Right side of an account row: Google «Основной», «Отвязать», or «Привязать» (X: a link, Telegram: a popup). */
export const AccountAction = ({ kind, linked, xStartHref, disabled, telegramReady, onLinkTelegram, onUnlink }: AccountActionProps) => {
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
  return (
    <button
      type="button"
      className={pill({ tone: "solid", size: "sm" })}
      disabled={disabled || !telegramReady}
      onClick={onLinkTelegram}
    >
      {t("link")}
    </button>
  );
};
