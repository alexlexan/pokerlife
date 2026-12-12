// web/src/widgets/shop/ui/balance-tile.tsx — «Твой баланс» with the progress to the next ticket; guests get «Войти».
import { useFormatter, useTranslations } from "next-intl";
import { Tile } from "@/components/ui/tile";
import { pill } from "@/components/ui/pill";
import { formatNumber } from "@/lib/format";
import { goToSignIn } from "@/shared/api";
import { TicketProgressBar, type TicketProgress } from "@/entities/shop";
import { Coin } from "@/entities/points";

export type BalanceTileProps = {
  /** null while it loads or when it failed to load */
  balance: number | null;
  loading: boolean;
  guest: boolean;
  progress: TicketProgress | null;
  /** account younger than 30 days: no «Хватает на билет» */
  prizeBlocked: boolean;
};

export const BalanceTile = ({ balance, loading, guest, progress, prizeBlocked }: BalanceTileProps) => {
  const t = useTranslations("shop");
  const tAuth = useTranslations("auth");
  const format = useFormatter();
  return (
    <Tile className="p-5 md:p-6">
      <p className="eyebrow">{t("balance")}</p>
      {guest ? (
        <button type="button" onClick={goToSignIn} className={`${pill({ tone: "solid", size: "md" })} mt-4`}>
          {tAuth("signIn")}
        </button>
      ) : (
        <p className="num mt-2 flex items-center gap-3 text-[44px] leading-none">
          <Coin className="size-7 border-[3px]" />
          {balance != null ? formatNumber(format, balance) : loading ? "…" : "—"}
        </p>
      )}
      {!guest && balance != null && progress && <TicketProgressBar progress={progress} locked={prizeBlocked} className="mt-4" />}
    </Tile>
  );
};
