"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useReportComment } from "../api/use-comments";

type ReportCommentButtonProps = {
  commentId: string;
};

/** «Пожаловаться» → «Жалоба отправлена» at once; a failed report brings the button back. */
export const ReportCommentButton = ({ commentId }: ReportCommentButtonProps) => {
  const t = useTranslations("comments");
  const report = useReportComment();
  const [reported, setReported] = useState(false);

  if (reported) return <span>{t("reported")}</span>;

  return (
    <button
      type="button"
      onClick={() => {
        setReported(true);
        report.mutate(commentId, { onError: () => setReported(false) });
      }}
      className="cursor-pointer font-semibold transition-colors hover:text-foreground"
    >
      {t("report")}
    </button>
  );
};
