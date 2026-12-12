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
  return <ProfileSettings />;
}
