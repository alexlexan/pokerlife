"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { Tile } from "@/components/ui/tile";
import { cn } from "@/lib/utils";
import { GoogleIcon, TelegramIcon, useTelegramLogin, type TelegramWidgetUser } from "@/features/link-accounts";
import { safePath } from "@/shared/lib/safe-path";
import { rememberLoginMethod } from "@/shared/lib/analytics/login-method";

type SignInViewProps = {
  /** Already a same-site path (page.tsx); checked again before navigating. */
  callbackUrl: string;
  /** Telegram bot id from the API, or null: no Telegram button. */
  telegramBotId: string | null;
  /** NextAuth sent the visitor back with ?error= (pages.signIn in lib/auth.ts). */
  failed: boolean;
};

/** The popup's fields exactly as Telegram sent them (the hash covers them), as strings for the form body. */
const widgetFields = (user: TelegramWidgetUser) =>
  Object.fromEntries(Object.entries(user).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)]));

export const SignInView = ({ callbackUrl, telegramBotId, failed }: SignInViewProps) => {
  const t = useTranslations("signIn");
  const telegram = useTelegramLogin(telegramBotId);
  const [error, setError] = useState<string | null>(failed ? t("error") : null);
  const [busy, setBusy] = useState(false);
  const target = safePath(callbackUrl, "/");

  const withTelegram = async (user: TelegramWidgetUser | null) => {
    if (!user) return; // the visitor closed the popup
    setBusy(true);
    setError(null);
    rememberLoginMethod("telegram");
    const res = await signIn("telegram", { ...widgetFields(user), redirect: false, redirectTo: target });
    if (res?.ok && !res.error) {
      window.location.assign(target);
      return;
    }
    setBusy(false);
    setError(t("telegramFailed"));
  };

  return (
    <Tile className="flex w-full max-w-[420px] flex-col items-center p-6 text-center md:p-8">
      <h1 className="font-display text-2xl font-bold tracking-tight md:text-3xl">{t("title")}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("subtitle")}</p>
      <button
        type="button"
        className={cn(pill({ tone: "ghost" }), "mt-6 w-full")}
        disabled={busy}
        onClick={() => {
          rememberLoginMethod("google");
          void signIn("google", { redirectTo: target });
        }}
      >
        <GoogleIcon className="size-[18px]" />
        {t("google")}
      </button>
      {telegramBotId && (
        <button
          type="button"
          className={cn(pill({ tone: "ghost" }), "mt-3 w-full")}
          disabled={busy || !telegram.ready}
          onClick={() => telegram.open((user) => void withTelegram(user))}
        >
          <TelegramIcon className="size-[18px]" />
          {t("telegram")}
        </button>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
    </Tile>
  );
};
