"use client";

import { useTranslations } from "next-intl";
import { useSendTest } from "@/features/notification-settings";
import { ApiError } from "@/lib/api";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { testResultLine } from "../lib/notify-text";

/** «Отправить тестовое»: one test notification to every usable channel now, the result in one line. */
export const TestSend = () => {
  const t = useTranslations("me.notifications");
  const test = useSendTest();
  const error =
    test.error instanceof ApiError && test.error.status === 429 ? t("test.tooMany") : test.error ? t("test.failed") : null;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-13">
      <button
        type="button"
        onClick={() => test.mutate()}
        disabled={test.isPending}
        className={cn("font-semibold text-brand-text hover:underline disabled:opacity-60", FOCUS_RING)}
      >
        {test.isPending ? t("test.sending") : t("test.send")}
      </button>
      <span role="status" className={cn(error ? "text-destructive" : "text-muted-foreground")}>
        {error ?? (test.data ? testResultLine(test.data, (k) => t(k)) : "")}
      </span>
    </div>
  );
};
