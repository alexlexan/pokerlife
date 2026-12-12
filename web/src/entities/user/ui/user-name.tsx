// web/src/entities/user/ui/user-name.tsx — a nickname in the user's nick style, followed by their «Океан» badge.
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { UserLook } from "@/types/api";
import { OCEAN_LOOKS } from "../lib/looks";
import { OceanBadge } from "./ocean-badge";
import { StyledNick } from "./styled-nick";

export type UserNameProps = {
  name: string;
  look?: UserLook | null;
  badgeSize?: number;
  className?: string;
  /** Wrap a long name over lines (plain inline text, e.g. under `line-clamp-2`) instead of truncating it to one line. */
  wrap?: boolean;
};

export const UserName = ({ name, look, badgeSize = 16, className, wrap = false }: UserNameProps) => {
  const t = useTranslations("shop");
  const badge = look?.badge ?? null;
  return (
    <span className={wrap ? className : cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <StyledNick styleId={look?.nick ?? null} className={wrap ? undefined : "truncate"}>{name}</StyledNick>
      {badge && (
        <OceanBadge
          badgeId={badge}
          size={badgeSize}
          label={t("badgeRank", { rank: OCEAN_LOOKS[badge]?.rank ?? 0 })}
          className={wrap ? "ml-1.5 align-middle" : "shrink-0"}
        />
      )}
    </span>
  );
};
