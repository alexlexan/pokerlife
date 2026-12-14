// api/src/lib/learn/quiz-deals.ts — «Кто выиграл?» hold'em pool, and the deal type and helpers (deal, LAYOUTS, NAMES)
// the other games' pools (quiz-deals-omaha/short-deck/razz.ts) share. Cards: rank 2-9 T J Q K A + suit s h d c.
// Each deal: 3 players (seat 1..6 on the PokerTable, marker D/SB/BB or none), no card twice; cards per hand and on
// the board by game (QuizGameDef.shape in quiz-games.ts): hold'em and short deck 2 + 5 (short deck 6 and up), Omaha
// 4 + 5, razz 7 and no board; stud: only the open cards (1–4; the two down cards are backs on the screen), no board,
// no markers (studDeal). Answers are never stored: quiz.ts computes them with the evaluator; each pool's test
// (quiz.test.ts here) pins them in a hand-written table.
// These are base deals: every request shuffles which hole cards sit where and remaps suits (quiz.ts, transformDeal).
// `level` orders a run (quiz.ts pickQuiz): easy = the hand categories differ plainly (set vs pair, flush vs straight,
// pair vs higher pair); medium = the same category decided by a kicker, second pair or the top card, a wheel, a simple
// split; hard = board traps (paired or flush/straight boards, counterfeits), deep kickers, splits on equal ranks.
export type QuizLevel = "easy" | "medium" | "hard";
export interface QuizDealSource {
  id: string; // stable, with the game's prefix: "d01" hold'em, "om01" Omaha, "sd01" short deck, "rz01" razz, "st01" stud
  level: QuizLevel;
  /** 5 cards; razz and stud have no board ([]). */
  board: string[];
  players: [QuizPlayerSource, QuizPlayerSource, QuizPlayerSource];
}
/** cards: 2 (hold'em, short deck), 4 (Omaha), 7 (razz, all face up at showdown) or 1–4 (stud: the open cards only). */
export interface QuizPlayerSource { name: { ru: string; en: string }; seat: 1 | 2 | 3 | 4 | 5 | 6; marker?: "D" | "SB" | "BB"; cards: string[] }

const P = (ru: string, en: string) => ({ ru, en });
export const ANNA = P("Анна", "Anna"), BORIS = P("Борис", "Boris"), VIKA = P("Вика", "Vika");

// Seat/marker layouts (index = deal number mod 4) and name rotations keep the table looking different deal to deal.
export const LAYOUTS: { seat: QuizPlayerSource["seat"]; marker?: "D" | "SB" | "BB" }[][] = [
  [{ seat: 1, marker: "SB" }, { seat: 3, marker: "BB" }, { seat: 5, marker: "D" }],
  [{ seat: 2, marker: "D" }, { seat: 4, marker: "SB" }, { seat: 6, marker: "BB" }],
  [{ seat: 1, marker: "BB" }, { seat: 4, marker: "D" }, { seat: 6, marker: "SB" }],
  [{ seat: 2, marker: "BB" }, { seat: 3, marker: "D" }, { seat: 5, marker: "SB" }],
];
export const NAMES = [[ANNA, BORIS, VIKA], [BORIS, VIKA, ANNA], [VIKA, ANNA, BORIS]];

export const E: QuizLevel = "easy", M: QuizLevel = "medium", H: QuizLevel = "hard";

/**
 * A deal numbered `n` in a pool with the id prefix `prefix` («d» hold'em, «om», «sd», «rz»): seats, markers and names
 * by `n`; `board` and each hand are cards separated by spaces (razz has no board: "").
 */
export function deal(n: number, level: QuizLevel, board: string, holes: [string, string, string], prefix = "d"): QuizDealSource {
  const layout = LAYOUTS[n % LAYOUTS.length];
  const names = NAMES[n % NAMES.length];
  const players = holes.map((h, i) => ({ name: names[i], ...layout[i], cards: h.split(" ") })) as QuizDealSource["players"];
  return { id: `${prefix}${String(n).padStart(2, "0")}`, level, board: board ? board.split(" ") : [], players };
}

/** A stud deal: open cards only, in rows (no seats on a table): seats 1/2/3, no markers, no board. */
export function studDeal(n: number, level: QuizLevel, ups: [string, string, string]): QuizDealSource {
  const names = NAMES[n % NAMES.length];
  const players = ups.map((u, i) => ({ name: names[i], seat: (i + 1) as 1 | 2 | 3, cards: u.split(" ") })) as QuizDealSource["players"];
  return { id: `st${String(n).padStart(2, "0")}`, level, board: [], players };
}

export const QUIZ_DEALS: QuizDealSource[] = [
  // d01 is the designed deal (frames IJ4p7Z0fBH / H4DP2isPDv): set of nines wins
  { id: "d01", level: E, board: ["Ks", "9h", "7d", "4c", "2s"], players: [
    { name: ANNA, seat: 1, marker: "SB", cards: ["Kh", "Qc"] },
    { name: BORIS, seat: 3, marker: "BB", cards: ["Kd", "Jd"] },
    { name: VIKA, seat: 5, marker: "D", cards: ["9c", "9d"] },
  ] },
  // kicker decides
  deal(2, M, "Qs 8h 5d 3c 2s", ["Qh Ac", "Qd Jc", "7h 7d"]),
  deal(3, M, "As 9h 6d 4c 2s", ["Ad Kh", "Jd Jc", "Ac Qh"]),
  deal(4, M, "Js 8h 4d 3c 2s", ["Jc Ac", "Jh Tc", "Jd 9c"]),
  deal(5, H, "Ts 7h 5d 2c 2s", ["9h 8d", "Ah Kc", "Ad Qc"]),
  // splits: board plays, or the same five cards
  deal(6, M, "As Ks Qs Js Ts", ["2h 3h", "4d 5d", "6c 7c"]),
  deal(7, H, "Ah Ad 8c 8s 5d", ["Kh 2c", "5h 4c", "Kd 3c"]),
  deal(8, M, "Ac Kd Qh Jc Ts", ["2h 3h", "4d 4c", "6s 7s"]),
  deal(9, H, "Kh 9d 6c 4s 3h", ["Jc Tc", "Ac Qd", "As Qh"]),
  deal(10, H, "8h 8d 8c Kd 2s", ["2c 2d", "Ah Kc", "As Kh"]),
  deal(11, H, "3s 3h 3d 9c Ks", ["9h 2c", "Ah Kc", "Kh Qd"]),
  // flush vs straight
  deal(12, E, "9h 8h 7h 2c Kd", ["Ah 4h", "6d 5c", "Kc 3d"]),
  deal(13, E, "Ts 9s 8s Kd 2h", ["Qs 3s", "7c 6d", "Jh Qd"]),
  deal(14, E, "5h 6h 7c 8d Kh", ["Ah 2h", "9c Tc", "4c 3d"]),
  // two pair vs two pair: third pair, counterfeit, kickers
  deal(15, M, "Ks Qh 7d 7c 3s", ["Ac 4c", "Qd Jd", "Kh Jc"]),
  deal(16, H, "Ks Kh 6d 6c 3s", ["4h 4c", "5h 5d", "Ac Qd"]),
  deal(17, M, "Qs 9d 6c 4h 2s", ["Qh 9c", "Qd 6d", "Kc Jd"]),
  deal(18, H, "Js 9h 5d 5c 2s", ["9d 8c", "Jh Ac", "Jd Kc"]),
  // full house vs full house
  deal(19, M, "8s 8h 4d 4c Kc", ["8d Kd", "Kh Qd", "4h Ks"]),
  deal(20, M, "Qs Qh 5d 5c 9s", ["Qd 2c", "Ah Ac", "9h 9d"]),
  // wheel and broadway
  deal(21, M, "5s 4h 3d Kc Kh", ["Kd 9s", "Ad 2c", "Jh Jd"]),
  deal(22, M, "Ah Kd Qc 9s 3h", ["Kh Js", "Ac Ad", "Jc Td"]),
  deal(23, M, "Ac 2d 3h 9s Jd", ["Jc 9d", "4c 5d", "Ad Kc"]),
  // pair on the board traps
  deal(24, H, "7s 7h Kd 4c 2s", ["Kc Qd", "Ah Qc", "Ad Jd"]),
  deal(25, M, "6s 6h 9d Tc 2s", ["Ah Ac", "8h 7c", "Qd Qh"]),
  // flush vs flush, quads, straight vs straight, high card, pairs, straight flush
  deal(26, H, "Ah 8h 5h 2d Kc", ["Jh 9h", "Ac Ad", "Qh 4h"]),
  deal(27, M, "Ks 9s 6s 3h 2d", ["As 5s", "Kh Kd", "Qs Js"]),
  deal(28, E, "9s 9h 4d 2c Kd", ["4h 4c", "9d 9c", "Kh Kc"]),
  deal(29, H, "5s 6h 7d Kc 2c", ["4c 3d", "8d 4s", "8h 9h"]),
  deal(30, H, "Ah 8d 6c 3s 2h", ["Kc Jd", "Kd Qc", "Js Tc"]),
  deal(31, E, "9c 8d 4h Js 2c", ["Qd Qc", "9h Ah", "8h Kc"]),
  deal(32, E, "Ac Kc Qc 3d 2h", ["Ad Ah", "Jc Tc", "Kd Kh"]),
  // easy: the categories differ plainly
  deal(33, E, "Kh 8c 8d 3s Jc", ["Ks Qd", "8s 2h", "Ah 5c"]),
  deal(34, E, "2h 7h Th Js 4c", ["Ah 3h", "Jd Jc", "8s 9c"]),
  deal(35, E, "Qd Qc 6h 6s 2d", ["Qh 7c", "Ac Kd", "Jh Ts"]),
  deal(36, E, "As 9d 5c 4h 2s", ["6d 3c", "Ah Ad", "Kd Kh"]),
  deal(37, E, "Td 7s 7c 3h Kd", ["7d 7h", "Kc Ks", "Ad Qd"]),
  deal(38, E, "Jh Th 9h 3c 2d", ["Qh Kh", "8c 7d", "Ah 4h"]),
  deal(39, E, "8s 5d 2c Qh Kc", ["Ad 3s", "8h 4c", "Qd 9s"]),
  deal(40, E, "6c 6d Jh 4s 9c", ["Jd 4d", "9d 9h", "Ac Kd"]),
  deal(41, E, "Ad 9c 7c 4c 2h", ["Kc 3c", "Ah As", "9d 9h"]),
  deal(42, E, "Ks Kd 5h 8c 3d", ["Kh 2c", "5d 5c", "Ac Ah"]),
  // medium: kickers, second and top pair, full house and flush by rank, straights, simple splits
  deal(43, M, "Th 6c 3d 2s 8h", ["Ts Kd", "Tc Qh", "Td 9c"]),
  deal(44, M, "As Jd 7h 4c 2d", ["Ah 7c", "Ad 4s", "Kc Kh"]),
  deal(45, M, "Ts Th Tc 5d 8s", ["8h 3c", "5c 5s", "Ad Ac"]),
  deal(46, M, "Qh 9h 4h 2h 6c", ["Ah 3s", "Kh Kd", "8h 7h"]),
  deal(47, M, "9d 8c 7s 2h Kd", ["6h 5c", "Tc Jh", "Td 6s"]),
  deal(48, M, "Kc 8d 8h 4s 2c", ["Kh Qd", "Ac 4d", "Qs Qc"]),
  deal(49, M, "5h 5c Jd 9s 3h", ["Jc 2d", "Ah Kh", "9c 8c"]),
  deal(50, M, "7c 7d 7h Ks 4d", ["Ah 2s", "Qc Js", "Tc 9c"]),
  deal(51, M, "Kd Qd Jc Th 4s", ["As 2c", "Ah 3d", "9c 8c"]),
  deal(52, M, "Ac Ad Kc Kd Qh", ["Jh Jd", "5s 5c", "Th 9s"]),
  deal(53, M, "4c 5d 3h Kh 9s", ["As 2d", "6c 2h", "7c 6d"]),
  deal(54, M, "Kc 9h 6s 3d 2c", ["Ah Qs", "2h 4s", "7d 8d"]),
  // hard: counterfeits, flush and straight boards, two sets of trips, deep kickers, equal-rank splits
  deal(55, H, "Qc Qd 8s 8h 3c", ["5d 5s", "Ah 2d", "Kc 9c"]),
  deal(56, H, "Ts 9d 4h 4s 2c", ["Ac 3d", "Ad 5c", "Kh Qh"]),
  deal(57, H, "Js 8s 6s 4s 2s", ["Qs 3d", "As Kd", "9s 9d"]),
  deal(58, H, "5c 6d 7h 8s 9c", ["Th 2d", "4h 4s", "Ac Kd"]),
  deal(59, H, "Ks Kh 6c 6d 2s", ["6h 2c", "Kd 3c", "2d 2h"]),
  deal(60, H, "Kd Td 7c 4h 2s", ["Ad 3c", "Ac 5d", "Qc Jh"]),
];
