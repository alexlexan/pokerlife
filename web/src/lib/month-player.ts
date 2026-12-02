import type { MonthPlayer } from "@/types/api";
import { formatMonthName, type Formatter } from "./format";

/** `home.monthTile` messages the labels use. */
type MonthTileT = (key: "pill" | "pillOf" | "leader", values?: { month: string }) => string;

/**
 * «Игрок месяца» tile labels from the data's period: the pill ("Игрок месяца · декабрь", "Игрок ноября",
 * "Лидер рейтинга") and the data month's name for "за ноябрь" (null for the all-time leader).
 */
export function monthTileLabels(
  player: Pick<MonthPlayer, "period" | "month">,
  t: MonthTileT,
  f: Formatter,
): { pill: string; month: string | null } {
  if (player.period === "allTime" || !player.month) return { pill: t("leader"), month: null };
  const month = formatMonthName(f, player.month);
  const pill = player.period === "previous" ? t("pillOf", { month: formatMonthName(f, player.month, true) }) : t("pill", { month });
  return { pill, month };
}
