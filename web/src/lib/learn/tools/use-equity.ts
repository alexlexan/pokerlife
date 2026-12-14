// web/src/lib/learn/tools/use-equity.ts — one worker per page; every input change starts a new job (its id makes
// replies of older jobs ignored). null input (fewer than 2 complete hands, 1–2 board cards) clears the result.
"use client";
import { useEffect, useRef, useState } from "react";
import type { EquityResult } from "./equity";
import type { EquityJob, EquityReply } from "./equity.worker";
import type { Game } from "./games";

export function useEquity(input: { game: Game; hands: string[][]; board: string[] } | null) {
  const worker = useRef<Worker | null>(null);
  const job = useRef(0);
  const [state, setState] = useState<{ result: EquityResult | null; running: boolean }>({ result: null, running: false });
  const key = input ? JSON.stringify(input) : "";

  useEffect(() => {
    const w = new Worker(new URL("./equity.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<EquityReply>) => {
      if (e.data.id !== job.current) return;
      setState({ result: e.data.result, running: !e.data.done });
    };
    w.onerror = () => setState({ result: null, running: false });
    worker.current = w;
    return () => w.terminate();
  }, []);

  useEffect(() => {
    const id = ++job.current;
    if (!input || !worker.current) {
      setState({ result: null, running: false });
      return;
    }
    setState((s) => ({ ...s, running: true }));
    worker.current.postMessage({ id, ...input } satisfies EquityJob);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is the input's identity
  }, [key]);

  return state;
}
