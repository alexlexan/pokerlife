// «Посчитайте сами» under glossary terms from TERM_TOOLS (equity, outs, pot-odds → equity; icm, bubble, chop → ICM).
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { TOOL_EXAMPLE, type Tool } from "@/lib/learn/tools/term-tools";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

type ToolBannerProps = { tool: Tool; className?: string };

export const ToolBanner = ({ tool, className }: ToolBannerProps) => {
  const t = useTranslations(`learn.tools.banner.${tool}`);
  return (
    <div
      className={cn(
        "flex flex-col gap-3.5 rounded-lg border border-brand/40 p-[18px] md:flex-row md:items-center md:gap-6 md:p-6",
        "bg-[linear-gradient(160deg,color-mix(in_srgb,var(--accent-brand)_22%,var(--surface)),var(--surface)_75%)]",
        "md:bg-[linear-gradient(100deg,color-mix(in_srgb,var(--accent-brand)_22%,var(--surface)),var(--surface)_70%)]",
        className,
      )}
    >
      <div className="flex-1">
        <h2 className="text-[19px] md:text-[22px]">{t("title")}</h2>
        <p className="mt-1.5 text-sm leading-normal text-muted-foreground">{t("text")}</p>
      </div>
      <Link
        href={TOOL_EXAMPLE[tool]}
        className={cn(
          "inline-flex h-11 items-center justify-center rounded-full bg-brand-solid px-5 text-sm font-semibold text-brand-foreground transition-opacity hover:opacity-90",
          FOCUS_RING,
        )}
      >
        {t("cta")}
      </Link>
    </div>
  );
};
