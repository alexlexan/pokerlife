"use client";

import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useLikePost } from "../model/use-like-post";

type LikeButtonProps = {
  post: Parameters<typeof useLikePost>[0];
  /** sm: a card footer — small heart with the count beside it; lg: the post's action bar — big heart only. */
  size?: "sm" | "lg";
};

export const LikeButton = ({ post, size = "sm" }: LikeButtonProps) => {
  const t = useTranslations("feed");
  const { liked, likeCount, toggle } = useLikePost(post);
  const large = size === "lg";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t("like")}
      aria-pressed={liked}
      className={cn(
        "cursor-pointer",
        large ? "transition-transform active:scale-90" : "flex items-center gap-1.5 transition-colors hover:text-brand",
      )}
    >
      <Heart className={cn(large ? "size-6" : "size-4", liked && "fill-brand text-brand")} />
      {!large && likeCount > 0 && likeCount}
    </button>
  );
};
