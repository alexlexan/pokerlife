import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { fetchTelegramBotId } from "@/lib/telegram-config";
import { NotificationsCard } from "@/widgets/notification-settings";
import { ProfileSettings } from "@/widgets/profile-settings";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "me" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function MePage({ params }: Props) {
  setRequestLocale((await params).locale);
  // server-side: the api's bot id (its TELEGRAM_BOT_TOKEN) and the web's X keys (runtime env); unset hides the row
  const telegramBotId = await fetchTelegramBotId();
  const xEnabled = !!(process.env.X_CLIENT_ID && process.env.X_CLIENT_SECRET);
  return <ProfileSettings telegramBotId={telegramBotId} xEnabled={xEnabled} aside={<NotificationsCard />} />;
}
