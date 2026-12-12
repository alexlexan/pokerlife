"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { Tile } from "@/components/ui/tile";
import { cn } from "@/lib/utils";
import { GoogleIcon, TelegramLoginButton, type TelegramWidgetUser } from "@/features/link-accounts";

type SignInViewProps = {
  /** Already a same-site path (page.tsx). */
  callbackUrl: string;
  telegramBot: string | null;
  /** NextAuth sent the visitor back with ?error= (pages.signIn in lib/auth.ts). */
  failed: boolean;
};

/** The widget's fields exactly as Telegram sent them (the hash covers them), as strings for the form body. */
const widgetFields = (user: TelegramWidgetUser) =>
  Object.fromEntries(Object.entries(user).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)]));

export const SignInView = ({ callbackUrl, telegramBot, failed }: SignInViewProps) => {
  const t = useTranslations("signIn");
  const [error, setError] = useState<string | null>(failed ? t("error") : null);
  const [busy, setBusy] = useState(false);

  const withTelegram = async (user: TelegramWidgetUser) => {
    setBusy(true);
    setError(null);
    const res = await signIn("telegram", { ...widgetFields(user), redirect: false, redirectTo: callbackUrl });
    if (res?.ok && !res.error) {
      window.location.assign(callbackUrl);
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
        onClick={() => void signIn("google", { redirectTo: callbackUrl })}
      >
        <GoogleIcon className="size-[18px]" />
        {t("google")}
      </button>
      {telegramBot && (
        <>
          <div className="my-4 flex w-full items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-line" />
            {t("or")}
            <span className="h-px flex-1 bg-line" />
          </div>
          <TelegramLoginButton bot={telegramBot} onAuth={(u) => void withTelegram(u)} size="large" />
        </>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
    </Tile>
  );
};
