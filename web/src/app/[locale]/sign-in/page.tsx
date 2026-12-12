import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { auth } from "@/lib/auth";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { safeCallbackUrl } from "@/shared/api";
import { SignInView } from "./sign-in-view";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ callbackUrl?: string | string[]; error?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "signIn" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** /sign-in?callbackUrl=… — Google, plus the Telegram widget when TELEGRAM_BOT_USERNAME is set (runtime env). */
export default async function SignInPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const query = await searchParams;
  const callbackUrl = safeCallbackUrl(query.callbackUrl);
  if (await auth()) redirect(callbackUrl);
  const telegramBot = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "") || null;
  return (
    <div className={cn(PAGE, "flex justify-center pb-16 pt-10 md:pt-16")}>
      <SignInView callbackUrl={callbackUrl} telegramBot={telegramBot} failed={!!query.error} />
    </div>
  );
}
