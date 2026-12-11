export type YearTotal = { year: number; total: number };

/** Change of the last year against the one before, in whole percent; null without a previous year to compare. */
export const lastYearGrowth = (years: YearTotal[]): number | null => {
  const last = years.at(-1);
  const prev = years.at(-2);
  return last && prev && prev.total > 0 ? Math.round(((last.total - prev.total) / prev.total) * 100) : null;
};
