// web/src/widgets/shop/ui/balance-tile.tsx — «Твой баланс» with the progress to the next ticket; guests get «Войти».
import { useFormatter, useTranslations } from "next-intl";
import { Tile } from "@/components/ui/tile";
import { pill } from "@/components/ui/pill";
import { formatNumber } from "@/lib/format";
import { goToSignIn } from "@/shared/api";
import type { TicketProgress } from "@/entities/shop";
import { Coin } from "@/entities/points";

const BAR = { backgroundImage: "linear-gradient(90deg, var(--accent-brand), var(--live))" };

export type BalanceTileProps = {
  /** null while it loads or when it failed to load */
  balance: number | null;
  loading: boolean;
  guest: boolean;
  progress: TicketProgress | null;
};

export const BalanceTile = ({ balance, loading, guest, progress }: BalanceTileProps) => {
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
      {!guest && balance != null && progress?.kind === "short" && (
        <div className="mt-4">
          <div className="flex items-center justify-between text-13">
            <span className="text-muted-foreground">{t("toTicket", { usd: progress.usd })}</span>
            <b className="font-semibold">{t("toTicketLeft", { n: formatNumber(format, progress.missing) })}</b>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/9">
            <div className="h-full rounded-full" style={{ ...BAR, width: `${progress.percent}%` }} />
          </div>
        </div>
      )}
      {!guest && balance != null && progress?.kind === "enough" && (
        <p className="mt-4 text-13 font-semibold text-live-text">{t("enoughForTicket", { usd: progress.usd })}</p>
      )}
    </Tile>
  );
};
