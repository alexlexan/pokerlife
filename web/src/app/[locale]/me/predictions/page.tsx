import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { InviteCard } from "@/features/invite-friends";
import { MyPredictions } from "@/widgets/my-predictions";
import { PointsHistory } from "@/widgets/points-history";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "me" });
  return { title: t("tabs.predictions"), robots: { index: false, follow: false } };
}

export default async function MyPredictionsPage({ params }: Props) {
  setRequestLocale((await params).locale);
  return (
    <MyPredictions
      side={
        <>
          <InviteCard />
          <PointsHistory className="hidden lg:block" />
        </>
      }
      bottom={<PointsHistory />}
    />
  );
}
