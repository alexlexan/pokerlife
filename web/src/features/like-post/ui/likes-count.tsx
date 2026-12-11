"use client";

import { useTranslations } from "next-intl";
import { usePostStats } from "@/entities/post";

type LikesCountProps = {
  post: Parameters<typeof usePostStats>[0];
};

/** «12 отметок „Нравится“» under the post's action bar. */
export const LikesCount = ({ post }: LikesCountProps) => {
  const t = useTranslations("comments");
  const { likeCount } = usePostStats(post);
  return <p className="num mt-2 text-sm font-semibold">{t("likes", { count: likeCount })}</p>;
};
