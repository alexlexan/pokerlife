// web/src/lib/learn/tools/use-equity.ts — one worker per page; every input change starts a new job (its id makes
// replies of older jobs ignored). null input (fewer than 2 complete hands, 1–2 board cards) clears the result.
// Every result remembers the input it belongs to; the hook returns it only for the current input (after a change the
// previous numbers are never shown), and `running` = the current input's job has not finished yet.
"use client";
import { useEffect, useRef, useState } from "react";
import type { EquityResult } from "./equity";
import type { EquityJob, EquityReply } from "./equity.worker";
import type { Game } from "./games";

type EquityInput = { game: Game; hands: string[][]; board: string[] };
const equityKey = (input: EquityInput | null) => (input ? JSON.stringify(input) : "");

export function useEquity(input: EquityInput | null) {
  const worker = useRef<Worker | null>(null);
  const job = useRef(0);
  const jobKey = useRef("");
  const [state, setState] = useState<{ result: EquityResult | null; running: boolean; key: string }>({ result: null, running: false, key: "" });
  const key = equityKey(input);

  useEffect(() => {
    const w = new Worker(new URL("./equity.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<EquityReply>) => {
      if (e.data.id !== job.current) return;
      setState({ result: e.data.result, running: !e.data.done, key: jobKey.current });
    };
    w.onerror = () => setState({ result: null, running: false, key: "" });
    worker.current = w;
    return () => w.terminate();
  }, []);

  useEffect(() => {
    const id = ++job.current;
    jobKey.current = key;
    if (!input || !worker.current) {
      setState({ result: null, running: false, key: "" });
      return;
    }
    setState((s) => ({ ...s, running: true }));
    worker.current.postMessage({ id, ...input } satisfies EquityJob);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is the input's identity
  }, [key]);

  return { result: state.key === key ? state.result : null, running: state.running };
}
