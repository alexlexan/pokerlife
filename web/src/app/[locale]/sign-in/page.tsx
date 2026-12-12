import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { auth } from "@/lib/auth";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { fetchTelegramBotId } from "@/lib/telegram-config";
import { safePath } from "@/shared/lib/safe-path";
import { SignInView } from "./sign-in-view";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ callbackUrl?: string | string[]; error?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "signIn" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** /sign-in?callbackUrl=… — Google, plus Telegram when the api has a bot token (GET /auth/telegram/config). */
export default async function SignInPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const query = await searchParams;
  const callbackUrl = safePath(query.callbackUrl, "/");
  if (await auth()) redirect(callbackUrl);
  const telegramBotId = await fetchTelegramBotId();
  return (
    <div className={cn(PAGE, "flex justify-center pb-16 pt-10 md:pt-16")}>
      <SignInView callbackUrl={callbackUrl} telegramBotId={telegramBotId} failed={!!query.error} />
    </div>
  );
}
