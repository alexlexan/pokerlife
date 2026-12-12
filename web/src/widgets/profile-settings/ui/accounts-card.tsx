"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Tile } from "@/components/ui/tile";
import { cn } from "@/lib/utils";
import {
  AccountRow,
  GoogleIcon,
  TelegramIcon,
  XIcon,
  accountErrorKey,
  errorCode,
  useAccounts,
  useLinkTelegram,
  useTelegramLogin,
  useUnlink,
  type LinkProvider,
} from "@/features/link-accounts";
import { accountRows, linkNotice, mePath, withoutLinkParams, type AccountKind, type Notice } from "../lib/account-rows";
import { AccountAction } from "./account-action";

type AccountsCardProps = {
  /** Telegram bot id from the API (GET /auth/telegram/config), or null when Telegram is off. */
  telegramBotId: string | null;
  /** X_CLIENT_ID and X_CLIENT_SECRET are set. */
  xEnabled: boolean;
};

const ICONS: Record<AccountKind, React.ReactNode> = {
  google: <GoogleIcon />,
  telegram: <TelegramIcon />,
  x: <XIcon />,
};

/** «Аккаунты» on /me: the sign-in Google, Telegram (sign-in + bot) and X (shown on the profile). */
export const AccountsCard = ({ telegramBotId, xEnabled }: AccountsCardProps) => {
  const t = useTranslations("me.accounts");
  const locale = useLocale();
  const params = useSearchParams();
  const { data, isError } = useAccounts();
  const linkTelegram = useLinkTelegram();
  const unlink = useUnlink();
  const telegram = useTelegramLogin(telegramBotId);
  // the X callback's result arrives in the URL once: keep it in state, then drop it from the address bar
  const [notice, setNotice] = useState<Notice | null>(() => linkNotice(new URLSearchParams(params.toString())));
  useEffect(() => {
    const clean = withoutLinkParams(window.location.pathname, window.location.search);
    if (clean) window.history.replaceState(null, "", clean);
  }, []);

  const fail = (provider: LinkProvider) => (e: unknown) =>
    setNotice({ tone: "error", key: accountErrorKey(errorCode(e), provider) });
  const busy = linkTelegram.isPending || unlink.isPending;

  const subtitle = (kind: AccountKind, handle: string | null, linked: boolean) => {
    if (linked) return handle ?? t(kind);
    return kind === "x" ? t("xHint") : t("telegramHint");
  };

  return (
    <Tile id="accounts" className="scroll-mt-24 p-5 md:p-7">
      <h2 className="font-display text-xl font-bold tracking-tight">{t("title")}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t("subtitle")}</p>
      {notice && (
        <p
          role="status"
          className={cn("mt-4 text-sm", notice.tone === "ok" ? "text-emerald-600 dark:text-emerald-400" : "text-destructive")}
        >
          {t(notice.key)}
        </p>
      )}
      {isError && <p className="mt-4 text-sm text-muted-foreground">{t("loadError")}</p>}
      {data && (
        <ul className="mt-5 flex flex-col gap-2.5">
          {accountRows(data, { telegramBotId, xEnabled }).map((row) => (
            <AccountRow
              key={row.kind}
              icon={ICONS[row.kind]}
              title={t(row.kind)}
              subtitle={subtitle(row.kind, row.handle, row.linked)}
              linked={row.linked}
              action={
                <AccountAction
                  kind={row.kind}
                  linked={row.linked}
                  xStartHref={`/api/link/x/start?return=${encodeURIComponent(mePath(locale))}`}
                  disabled={busy}
                  telegramReady={telegram.ready}
                  onLinkTelegram={() =>
                    telegram.open((user) =>
                      user
                        ? linkTelegram.mutate(user, {
                            onSuccess: () => setNotice({ tone: "ok", key: "linked.telegram" }),
                            onError: fail("telegram"),
                          })
                        : setNotice({ tone: "error", key: "errors.cancelled" }),
                    )
                  }
                  onUnlink={(provider) =>
                    unlink.mutate(provider, {
                      onSuccess: () => setNotice({ tone: "ok", key: `unlinked.${provider}` }),
                      onError: fail(provider),
                    })
                  }
                />
              }
            />
          ))}
        </ul>
      )}
    </Tile>
  );
};
