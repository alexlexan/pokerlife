// api/src/lib/learn/quiz-deals.ts — «Кто выиграл?» pool. Cards: rank 2-9 T J Q K A + suit s h d c.
// Each deal: 5 board cards, 3 players (seat 1..6 on the PokerTable, marker D/SB/BB or none), no card twice.
// Answers are never stored: quiz.ts computes them with the evaluator; quiz.test.ts pins them in a hand-written table.
// These are base deals: every request shuffles which hole cards sit where and remaps suits (quiz.ts, transformDeal).
export interface QuizDealSource {
  id: string; // stable, e.g. "d01"
  board: [string, string, string, string, string];
  players: [QuizPlayerSource, QuizPlayerSource, QuizPlayerSource];
}
export interface QuizPlayerSource { name: { ru: string; en: string }; seat: 1 | 2 | 3 | 4 | 5 | 6; marker?: "D" | "SB" | "BB"; cards: [string, string] }

const P = (ru: string, en: string) => ({ ru, en });
export const ANNA = P("Анна", "Anna"), BORIS = P("Борис", "Boris"), VIKA = P("Вика", "Vika");

type Board = QuizDealSource["board"];
type Hole = [string, string];

// Seat/marker layouts (index = deal number mod 4) and name rotations keep the table looking different deal to deal.
const LAYOUTS: { seat: QuizPlayerSource["seat"]; marker?: "D" | "SB" | "BB" }[][] = [
  [{ seat: 1, marker: "SB" }, { seat: 3, marker: "BB" }, { seat: 5, marker: "D" }],
  [{ seat: 2, marker: "D" }, { seat: 4, marker: "SB" }, { seat: 6, marker: "BB" }],
  [{ seat: 1, marker: "BB" }, { seat: 4, marker: "D" }, { seat: 6, marker: "SB" }],
  [{ seat: 2, marker: "BB" }, { seat: 3, marker: "D" }, { seat: 5, marker: "SB" }],
];
const NAMES = [[ANNA, BORIS, VIKA], [BORIS, VIKA, ANNA], [VIKA, ANNA, BORIS]];

function deal(n: number, board: string, holes: [string, string, string]): QuizDealSource {
  const layout = LAYOUTS[n % LAYOUTS.length];
  const names = NAMES[n % NAMES.length];
  const players = holes.map((h, i) => ({ name: names[i], ...layout[i], cards: h.split(" ") as Hole })) as QuizDealSource["players"];
  return { id: `d${String(n).padStart(2, "0")}`, board: board.split(" ") as Board, players };
}

export const QUIZ_DEALS: QuizDealSource[] = [
  // d01 is the designed deal (frames IJ4p7Z0fBH / H4DP2isPDv): set of nines wins
  { id: "d01", board: ["Ks", "9h", "7d", "4c", "2s"], players: [
    { name: ANNA, seat: 1, marker: "SB", cards: ["Kh", "Qc"] },
    { name: BORIS, seat: 3, marker: "BB", cards: ["Kd", "Jd"] },
    { name: VIKA, seat: 5, marker: "D", cards: ["9c", "9d"] },
  ] },
  // kicker decides
  deal(2, "Qs 8h 5d 3c 2s", ["Qh Ac", "Qd Jc", "7h 7d"]),
  deal(3, "As 9h 6d 4c 2s", ["Ad Kh", "Jd Jc", "Ac Qh"]),
  deal(4, "Js 8h 4d 3c 2s", ["Jc Ac", "Jh Tc", "Jd 9c"]),
  deal(5, "Ts 7h 5d 2c 2s", ["9h 8d", "Ah Kc", "Ad Qc"]),
  // splits: board plays, or the same five cards
  deal(6, "As Ks Qs Js Ts", ["2h 3h", "4d 5d", "6c 7c"]),
  deal(7, "Ah Ad 8c 8s 5d", ["Kh 2c", "5h 4c", "Kd 3c"]),
  deal(8, "Ac Kd Qh Jc Ts", ["2h 3h", "4d 4c", "6s 7s"]),
  deal(9, "Kh 9d 6c 4s 3h", ["Jc Tc", "Ac Qd", "As Qh"]),
  deal(10, "8h 8d 8c Kd 2s", ["2c 2d", "Ah Kc", "As Kh"]),
  deal(11, "3s 3h 3d 9c Ks", ["9h 2c", "Ah Kc", "Kh Qd"]),
  // flush vs straight
  deal(12, "9h 8h 7h 2c Kd", ["Ah 4h", "6d 5c", "Kc 3d"]),
  deal(13, "Ts 9s 8s Kd 2h", ["Qs 3s", "7c 6d", "Jh Qd"]),
  deal(14, "5h 6h 7c 8d Kh", ["Ah 2h", "9c Tc", "4c 3d"]),
  // two pair vs two pair: third pair, counterfeit, kickers
  deal(15, "Ks Qh 7d 7c 3s", ["Ac 4c", "Qd Jd", "Kh Jc"]),
  deal(16, "Ks Kh 6d 6c 3s", ["4h 4c", "5h 5d", "Ac Qd"]),
  deal(17, "Qs 9d 6c 4h 2s", ["Qh 9c", "Qd 6d", "Kc Jd"]),
  deal(18, "Js 9h 5d 5c 2s", ["9d 8c", "Jh Ac", "Jd Kc"]),
  // full house vs full house
  deal(19, "8s 8h 4d 4c Kc", ["8d Kd", "Kh Qd", "4h Ks"]),
  deal(20, "Qs Qh 5d 5c 9s", ["Qd 2c", "Ah Ac", "9h 9d"]),
  // wheel and broadway
  deal(21, "5s 4h 3d Kc Kh", ["Kd 9s", "Ad 2c", "Jh Jd"]),
  deal(22, "Ah Kd Qc 9s 3h", ["Kh Js", "Ac Ad", "Jc Td"]),
  deal(23, "Ac 2d 3h 9s Jd", ["Jc 9d", "4c 5d", "Ad Kc"]),
  // pair on the board traps
  deal(24, "7s 7h Kd 4c 2s", ["Kc Qd", "Ah Qc", "Ad Jd"]),
  deal(25, "6s 6h 9d Tc 2s", ["Ah Ac", "8h 7c", "Qd Qh"]),
  // flush vs flush, quads, straight vs straight, high card, pairs, straight flush
  deal(26, "Ah 8h 5h 2d Kc", ["Jh 9h", "Ac Ad", "Qh 4h"]),
  deal(27, "Ks 9s 6s 3h 2d", ["As 5s", "Kh Kd", "Qs Js"]),
  deal(28, "9s 9h 4d 2c Kd", ["4h 4c", "9d 9c", "Kh Kc"]),
  deal(29, "5s 6h 7d Kc 2c", ["4c 3d", "8d 4s", "8h 9h"]),
  deal(30, "Ah 8d 6c 3s 2h", ["Kc Jd", "Kd Qc", "Js Tc"]),
  deal(31, "9c 8d 4h Js 2c", ["Qd Qc", "9h Ah", "8h Kc"]),
  deal(32, "Ac Kc Qc 3d 2h", ["Ad Ah", "Jc Tc", "Kd Kh"]),
];
