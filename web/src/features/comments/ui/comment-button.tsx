"use client";

import { MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";

type CommentButtonProps = {
  onClick: () => void;
};

/** Speech-bubble icon in a post's action bar: focuses the comment input. */
export const CommentButton = ({ onClick }: CommentButtonProps) => {
  const t = useTranslations("comments");
  return (
    <button type="button" onClick={onClick} aria-label={t("comment")} className="cursor-pointer">
      <MessageCircle className="size-6 -scale-x-100" />
    </button>
  );
};
