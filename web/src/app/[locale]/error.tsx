"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { pill } from "@/components/ui/pill";
import { Tile } from "@/components/ui/tile";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

/** Any render error below the locale layout, e.g. the API is down: an error page (HTTP 500), never a 404. */
export default function ErrorPage({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  const t = useTranslations("errorPage");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className={cn(PAGE, "pt-8 pb-16 md:pt-16")}>
      <Tile className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-4 px-6 py-10 text-center md:px-10 md:py-14">
        <h1 className="text-2xl leading-tight md:text-[32px]">{t("title")}</h1>
        <p className="text-muted-foreground">{t("text")}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          {/* Re-fetches the segment's server data, not just a client re-render. */}
          <button type="button" className={pill({ tone: "solid" })} onClick={() => unstable_retry()}>
            {t("retry")}
          </button>
          <Link href="/" className={pill({ tone: "ghost" })}>
            {t("home")}
          </Link>
        </div>
      </Tile>
    </div>
  );
}
