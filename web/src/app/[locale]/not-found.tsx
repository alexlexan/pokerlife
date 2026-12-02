import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { pill } from "@/components/ui/pill";
import { Tile } from "@/components/ui/tile";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

/** `notFound()` anywhere below the locale layout: a real 404 (the record does not exist). */
export default async function NotFound() {
  const t = await getTranslations("errorPage");

  return (
    <div className={cn(PAGE, "pt-8 pb-16 md:pt-16")}>
      <Tile className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-4 px-6 py-10 text-center md:px-10 md:py-14">
        <h1 className="text-2xl leading-tight md:text-[32px]">{t("notFoundTitle")}</h1>
        <p className="text-muted-foreground">{t("notFoundText")}</p>
        <Link href="/" className={cn(pill({ tone: "solid" }), "mt-2")}>
          {t("home")}
        </Link>
      </Tile>
    </div>
  );
}
