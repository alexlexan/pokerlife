import { getTranslations } from "next-intl/server";
import type { PlayerDetail, PlayerResult } from "@/types/api";
import { Tile } from "@/components/ui/tile";
import { ResultRow } from "@/entities/player";
import type { Locale } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { splitResults } from "../lib/results";
import { ResultHistory } from "./result-history";

const RESULTS_PREVIEW = 10;
const ONLINE_MAX = 50;
const COLUMNS = ["date", "tournament", "place", "prize"] as const;

type ResultsPanelProps = {
  player: PlayerDetail;
  locale: Locale;
  /** All-time live cashes (the profile holds only the last 2 years). */
  total: number;
};

type HistoryProps = {
  player: PlayerDetail;
  locale: Locale;
  online: boolean;
  rows: PlayerResult[];
  total: number;
  preview: number;
};

/** First `preview` rows server-rendered; ResultHistory takes over on «Show all». */
const History = ({ player, locale, online, rows, total, preview }: HistoryProps) => {
  const shown = rows.slice(0, preview);
  return (
    <ResultHistory slug={player.slug} online={online} initial={rows} total={total} shownCount={shown.length}>
      {shown.map((r) => (
        <ResultRow key={r.id} result={r} locale={locale} />
      ))}
    </ResultHistory>
  );
};

/** Live results table (newest first) and, folded below, the online ones. */
export const ResultsPanel = async ({ player, locale, total }: ResultsPanelProps) => {
  const t = await getTranslations({ locale, namespace: "players" });
  const { live, online } = splitResults(player.results);
  const onlineTotal = player.onlineResultsTotal ?? online.length;

  return (
    <>
      {total ? (
        <Tile className="mt-4">
          <div className="hidden grid-cols-[120px_1fr_70px_140px] gap-4 border-b border-ink/7 px-5 py-3 md:grid">
            {COLUMNS.map((k, i) => (
              <span key={k} className={cn("eyebrow tracking-[0.12em]", i === 2 && "text-center", i === 3 && "text-right")}>
                {t(k)}
              </span>
            ))}
          </div>
          <History player={player} locale={locale} online={false} rows={live} total={total} preview={RESULTS_PREVIEW} />
        </Tile>
      ) : (
        <p className="py-16 text-center text-muted-foreground">{t("noResults")}</p>
      )}
      {onlineTotal > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-13 font-semibold text-brand">
            {t("online")} ({onlineTotal})
          </summary>
          <Tile className="mt-3">
            <History player={player} locale={locale} online rows={online} total={onlineTotal} preview={ONLINE_MAX} />
          </Tile>
        </details>
      )}
    </>
  );
};
