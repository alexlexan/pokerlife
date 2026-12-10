// api/src/lib/points/payouts.ts — pool (parimutuel) settlement: pure, no DB.
export interface StakeLine {
  id: string;
  outcomeId: string;
  amount: number;
}

export interface Settlement {
  /** stake id → points returned to its owner (0 = lost). */
  payouts: Record<string, number>;
  /** true = every stake is returned (void, or nobody backed the winner). */
  refund: boolean;
  /** Points lost to rounding down. */
  burned: number;
}

/** Winners share the whole pool: floor(stake × total / winnerPool). `winnerId` null = void. */
export function computePayouts(stakes: StakeLine[], winnerId: string | null): Settlement {
  const total = stakes.reduce((n, st) => n + st.amount, 0);
  const winnerPool = winnerId === null ? 0 : stakes.filter((st) => st.outcomeId === winnerId).reduce((n, st) => n + st.amount, 0);
  if (winnerPool === 0) {
    return { payouts: Object.fromEntries(stakes.map((st) => [st.id, st.amount])), refund: true, burned: 0 };
  }
  const payouts: Record<string, number> = {};
  let paid = 0;
  for (const st of stakes) {
    const p = st.outcomeId === winnerId ? Math.floor((st.amount * total) / winnerPool) : 0;
    payouts[st.id] = p;
    paid += p;
  }
  return { payouts, refund: false, burned: total - paid };
}
