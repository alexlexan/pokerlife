// /learn/quiz — «Кто выиграл?»: 10 deals from GET /learn/quiz, played on the client (quiz-view.tsx).
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";
import { QuizView } from "./quiz-view";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "learn.quiz" });
  return pageMetadata({ locale, path: "/learn/quiz", title: t("title"), description: t("description") });
}

export default async function QuizPage({ params }: Props) {
  setRequestLocale((await params).locale);
  return <QuizView />;
}
