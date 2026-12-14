// web/src/lib/learn/tools/icm.ts — Malmuth–Harville ICM for 2–9 stacks: P(1st) = chip share, then the same over the
// rest. Memo by the set of players still left (their count fixes the place), 2^9 states — instant.
// Payouts: places 1..N for N players; missing places pay 0 (bubble), extra places are ignored.

const prizes = (n: number, payouts: number[]) => Array.from({ length: n }, (_, k) => payouts[k] ?? 0);

export function icm(stacks: number[], payouts: number[]): number[] {
  const n = stacks.length;
  const pay = prizes(n, payouts);
  const memo = new Map<number, Float64Array>();
  const rec = (mask: number, place: number): Float64Array => {
    const hit = memo.get(mask);
    if (hit) return hit;
    const out = new Float64Array(n);
    let total = 0;
    for (let i = 0; i < n; i++) if (mask & (1 << i)) total += stacks[i];
    if (place < n && total > 0)
      for (let i = 0; i < n; i++) {
        if (!(mask & (1 << i))) continue;
        const p = stacks[i] / total;
        out[i] += p * pay[place];
        const sub = rec(mask & ~(1 << i), place + 1);
        for (let j = 0; j < n; j++) out[j] += p * sub[j];
      }
    memo.set(mask, out);
    return out;
  };
  return Array.from(rec((1 << n) - 1, 0));
}

/** Chip-chop deal: each gets the smallest prize among places 1..N, the rest of the pool by chip share. */
export function chipChop(stacks: number[], payouts: number[]): number[] {
  const n = stacks.length;
  const pay = prizes(n, payouts);
  const floor = Math.min(...pay);
  const rest = pay.reduce((a, b) => a + b, 0) - floor * n;
  const total = stacks.reduce((a, b) => a + b, 0);
  return stacks.map((s) => floor + (total ? (rest * s) / total : 0));
}
