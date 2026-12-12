// web/src/app/[locale]/me/subscriptions/page.tsx
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MySubscriptions } from "@/widgets/my-subscriptions";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "me" });
  return { title: t("tabs.subscriptions"), robots: { index: false, follow: false } };
}

export default async function MySubscriptionsPage({ params }: Props) {
  setRequestLocale((await params).locale);
  return <MySubscriptions />;
}
