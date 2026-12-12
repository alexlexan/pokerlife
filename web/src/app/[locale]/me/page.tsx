import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ProfileSettings } from "@/widgets/profile-settings";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "me" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function MePage({ params }: Props) {
  setRequestLocale((await params).locale);
  // runtime env (not NEXT_PUBLIC): set on the server, a restart is enough; unset hides the row
  const telegramBot = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "") || null;
  const xEnabled = !!(process.env.X_CLIENT_ID && process.env.X_CLIENT_SECRET);
  return <ProfileSettings telegramBot={telegramBot} xEnabled={xEnabled} />;
}
