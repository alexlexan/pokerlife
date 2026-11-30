import type { Metadata } from "next";
import { Onest, Unbounded } from "next/font/google";
import "../globals.css";
import { getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Providers } from "@/components/providers";
import { Header } from "@/components/header";
import { MobileTabBar } from "@/components/mobile-tab-bar";

const onest = Onest({
  variable: "--font-onest",
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700"],
});

const unbounded = Unbounded({
  variable: "--font-unbounded",
  subsets: ["latin", "cyrillic"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "PokerLife",
  description: "The world of professional poker",
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as "en" | "ru")) {
    notFound();
  }

  const messages = await getMessages();

  return (
    <html
      lang={locale}
      className={`${onest.variable} ${unbounded.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <div aria-hidden className="app-aura" />
        <div aria-hidden className="app-grain" />
        <Providers messages={messages} locale={locale}>
          <Header />
          <main className="flex-1 pb-24 md:pb-0">{children}</main>
          <MobileTabBar />
        </Providers>
      </body>
    </html>
  );
}
