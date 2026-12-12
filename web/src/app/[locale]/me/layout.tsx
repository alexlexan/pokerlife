import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { auth } from "@/lib/auth";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { MeTabs } from "@/widgets/me-tabs";
import { SignInPrompt } from "./sign-in-prompt";

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function MeLayout({ children, params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "me" });
  const session = await auth();
  return (
    <div className={cn(PAGE, "pb-16 pt-6 md:pt-10")}>
      <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{t("eyebrow")}</span>
      <div className="mt-2.5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <h1 className="font-display text-[26px] font-bold leading-none tracking-tight md:text-[44px]">{t("title")}</h1>
        {session && <MeTabs />}
      </div>
      <div className="mt-6 md:mt-8">{session ? children : <SignInPrompt />}</div>
    </div>
  );
}
