// web/src/lib/learn/tools/games.ts — the equity calculator's games.
export type Game = "nlh" | "plo4" | "plo5";
export const GAMES: readonly Game[] = ["nlh", "plo4", "plo5"];
export const isGame = (s: string | null | undefined): s is Game => !!s && (GAMES as readonly string[]).includes(s);
/** Hole cards per hand. */
export const HOLE: Record<Game, number> = { nlh: 2, plo4: 4, plo5: 5 };
export const SEATS = 9;
/** 5-card evaluations per hand per board: holdem 1 (one 7-card pass), Omaha C(4,2)·C(5,3)=60, PLO5 C(5,2)·10=100. */
export const evalWeight = (g: Game) => (g === "nlh" ? 1 : g === "plo4" ? 60 : 100);
