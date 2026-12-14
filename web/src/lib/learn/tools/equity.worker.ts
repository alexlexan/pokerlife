// web/src/lib/learn/tools/equity.worker.ts — runs one equity job at a time. Exact jobs post one result; simulations
// post after every batch until the largest standard error < 0.1 p.p. or 2 s pass. A newer job id cancels the
// current loop (checked between batches).
import { indexOf } from "./deck";
import { equityExact, equitySample, maxStdErr, newTally, planMode, simBatch, toResult, type EquityResult } from "./equity";
import type { Game } from "./games";

export interface EquityJob { id: number; game: Game; hands: string[][]; board: string[] }
export interface EquityReply { id: number; result: EquityResult | null; done: boolean }

const TARGET_ERR = 0.001;
const BUDGET_MS = 2000;
let current = 0;

self.onmessage = (e: MessageEvent<EquityJob>) => {
  const { id, game } = e.data;
  current = id;
  const send = (result: EquityResult | null, done: boolean) => (self as unknown as Worker).postMessage({ id, result, done } satisfies EquityReply);
  try {
    const hands = e.data.hands.map((h) => h.map(indexOf));
    const board = e.data.board.map(indexOf);
    if (planMode(game, hands.length, board.length) === "exact") return send(equityExact(game, hands, board), true);
    const tally = newTally(hands.length);
    const start = performance.now();
    const step = () => {
      if (current !== id) return;
      try {
        equitySample(game, hands, board, simBatch(game, hands.length), Math.random, tally);
        const r = toResult(tally, "sim");
        const done = maxStdErr(r) < TARGET_ERR || performance.now() - start > BUDGET_MS;
        send(r, done);
        if (!done) setTimeout(step, 0); // yield so a newer job's message can arrive
      } catch {
        send(null, true);
      }
    };
    step();
  } catch {
    send(null, true);
  }
};
