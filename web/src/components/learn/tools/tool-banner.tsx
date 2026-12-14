// «Посчитайте сами» under glossary terms from TERM_TOOLS (equity, outs, pot-odds → equity; icm, bubble, chop → ICM).
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { TOOL_EXAMPLE, type Tool } from "@/lib/learn/tools/term-tools";
import { BANNER, BANNER_CTA } from "../blocks";
import { cn } from "@/lib/utils";

type ToolBannerProps = { tool: Tool; className?: string };

export const ToolBanner = ({ tool, className }: ToolBannerProps) => {
  const t = useTranslations(`learn.tools.banner.${tool}`);
  return (
    <div
      className={cn(BANNER, className)}
    >
      <div className="flex-1">
        <h2 className="text-[19px] md:text-[22px]">{t("title")}</h2>
        <p className="mt-1.5 text-sm leading-normal text-muted-foreground">{t("text")}</p>
      </div>
      <Link
        href={TOOL_EXAMPLE[tool]}
        className={BANNER_CTA}
      >
        {t("cta")}
      </Link>
    </div>
  );
};
