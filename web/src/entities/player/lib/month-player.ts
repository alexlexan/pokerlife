import type { MonthPlayer } from "@/types/api";
import { formatMonthName, type Formatter } from "@/lib/format";

/** `home.monthTile` messages the labels use. */
type MonthTileT = (key: "pill" | "pillOf" | "leader", values?: { month: string }) => string;

/**
 * «Игрок месяца» tile labels from the data's period: the pill ("Игрок месяца · декабрь", "Игрок ноября",
 * "Лидер рейтинга") and the data month's name for "за ноябрь" (null for the all-time leader).
 */
export const monthTileLabels = (
  player: Pick<MonthPlayer, "period" | "month">,
  t: MonthTileT,
  f: Formatter,
): { pill: string; month: string | null } => {
  if (player.period === "allTime" || !player.month) return { pill: t("leader"), month: null };
  const month = formatMonthName(f, player.month);
  const pill = player.period === "previous" ? t("pillOf", { month: formatMonthName(f, player.month, true) }) : t("pill", { month });
  return { pill, month };
};

const MEDAL: Record<number, string> = { 1: "🏆", 2: "🥈", 3: "🥉" };

/** The month's best cash for the tile: «🥈 WSOP», «#5 Main Event»; 🏆 when the place is unknown. */
export const bestCashLabel = (best: { position: number | null; seriesName: string | null; tournament: string | null }, short: (name: string) => string): string | null => {
  const name = best.seriesName ? short(best.seriesName) : best.tournament;
  if (!name) return null;
  const mark = (best.position && MEDAL[best.position]) || (best.position ? `#${best.position}` : "🏆");
  return `${mark} ${name}`;
};
