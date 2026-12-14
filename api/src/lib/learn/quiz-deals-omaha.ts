// api/src/lib/learn/quiz-deals-omaha.ts — Omaha «Кто выиграл?» pool; quiz-games.ts grades it (omaha.ts: exactly two
// hole cards and three board cards). 4 cards a hand, 5 on the board. Levels as in quiz-deals.ts, Omaha traps:
// easy — plainly different categories, every hand honestly 2 + 3; medium — one suited card in the hand (no flush), four
// to a straight on the board, three of a kind in the hand is a pair, the kicker is the second hole card, simple splits;
// hard — two pair in the hand on a paired board, nut flush vs second flush, flush vs full house, the board's straight /
// two pair / quads don't play, splits on equal hole cards. Answers are pinned by hand in quiz-omaha.test.ts.
// Comments name players by position in the deal (игрок 1/2/3), not by name: names rotate with the deal number.
import { deal, E, M, H, type QuizDealSource } from "./quiz-deals";

const om = (n: number, level: QuizDealSource["level"], board: string, holes: [string, string, string]) =>
  deal(n, level, board, holes, "om");

export const OMAHA_DEALS: QuizDealSource[] = [
  // ── easy ──
  // om01 — сет против пары: у игрока 2 карманные девятки + девятка стола; у игрока 1 только пара королей.
  om(1, E, "Kh 9c 5d 2s 7h", ["Ac Kd Qs Jc", "9h 9d 4c 3s", "Td Jh Qc 8s"]),
  // om02 — флеш против стрита: у игрока 3 две пики на руке (A♠3♠) + три пики стола; у игрока 1 стрит 5–9.
  om(2, E, "8s 6s 2s Td 7c", ["9h 5d Kc Kh", "Ac Qc Jh 4d", "As 3s 4h Th"]),
  // om03 — стрит против двух пар: игрок 1 берёт Q-9 с руки и K-J-T со стола (стрит до короля); у игрока 2 короли и валеты.
  om(3, E, "Jh Tc 5d 3s Kc", ["Qs 9h 2c 2d", "Kd Jd 6h 7s", "Ah 5h 6c 8d"]),
  // om04 — фулл-хаус против флеша: у игрока 3 карманные короли + K-7-7 стола; флеш игрока 2 (A♥5♥) ниже.
  om(4, E, "7h 7c Kh 3h 9s", ["Qs Qd 5c 6c", "Ah 5h Jc Td", "Kd Ks 8d 2s"]),
  // om05 — сет против двух пар: восьмёрки игрока 2 с восьмёркой стола старше дам и валетов игрока 1.
  om(5, E, "Qh 8c 4d 3s Jd", ["Qs Jh 6c 6d", "8h 8s Ac Kd", "As 5c 2h 9d"]),
  // om06 — флеш против сета: у игрока 1 две бубны (A♦T♦) к трём бубнам стола; сет королей ниже.
  om(6, E, "Jd 6d 2d Kc 9s", ["Ad Td 4c 4h", "Kh Ks 7c 8c", "Qs Jc Jh 3c"]),
  // om07 — стрит против пары: у игрока 3 семёрка и шестёрка к 9-8-5 стола; у остальных пары королей и дам.
  om(7, E, "9c 8h 5d Ks 2c", ["Ah Kd 4c Jh", "Qc Qd Jc Td", "7d 6s 3h 3s"]),
  // om08 — фулл-хаус против стрита: карманные восьмёрки игрока 2 + 8-T-T стола; у игрока 1 стрит до валета.
  om(8, E, "Ts Tc 6h 8d 9c", ["Jh 7s 2d 3d", "8h 8s Ad Kh", "Qh Qd 4s 5s"]),
  // om09 — две пары против пары: игрок 2 играет J-7 с руки к J-7 стола; пара тузов игрока 3 ниже.
  om(9, E, "Ah Js 7d 4c 2h", ["Kd Kc 9h 8h", "Jc 7c Ts 6s", "Ad Qc 8s 9c"]),
  // om10 — каре против фулл-хауса: карманные девятки игрока 1 + две девятки стола; у игрока 2 фулл на королях.
  om(10, E, "9d 9s 5c Kh 2d", ["9h 9c 3s 4s", "Kc Ks 7h 8h", "Ad 5d Jd Qc"]),
  // om11 — флеш против стрита и двух пар: A♣7♣ игрока 3 к трём трефам стола; стрит игрока 2 (T-9) ниже.
  om(11, E, "Qc 8c 3c Js 5h", ["Qd Jd 4h 6s", "Ks 9h Td 2s", "Ac 7c 7d 4s"]),
  // om12 — стрит против сета: у игрока 1 9-8 к 7-6-5 стола; сет дам игрока 2 ниже.
  om(12, E, "5c 6h 7d Qs 2h", ["8s 9c Ah Ad", "Qh Qd 3c 3s", "Kc Kh Js Td"]),

  // ── medium ──
  // om13 — у игрока 1 одна черва: на столе четыре червы, но флеша у него нет; игрок 2 забирает двумя парами T-8.
  om(13, M, "2h 5h 8h Th 3c", ["Ah Kd Qc Js", "Ts 8d 4c 4s", "9c 7d 6s 2d"]),
  // om14 — на столе четыре карты стрита (9-T-J-Q), у игроков 2 и 3 только по одной недостающей (король, восьмёрка) — стрита нет; сет валетов игрока 1.
  om(14, M, "9s Th Jd Qc 4h", ["Jh Jc 7d 6c", "Ks 2c 2d 3s", "Kh 8c 5d 5s"]),
  // om15 — три семёрки на руке игрока 1 — это только пара (с руки играют две); пара королей игрока 2 старше.
  om(15, M, "Kd 8s 4c 2h Jc", ["7h 7d 7c As", "Ks Qh 3d 5s", "Jh Th 9d 6c"]),
  // om16 — у всех пара дам, кикер — вторая карта руки: туз игрока 3 старше короля и валета.
  om(16, M, "Qs 9d 6h 3c 2s", ["Qh Kc 8d 7c", "Qd Jh Th 4c", "Qc As Td 5h"]),
  // om17 — на столе четыре трефы: туз треф игрока 1 один — в Омахе флеша нет (в холдеме был бы натс); две мелкие трефы игрока 2 — флеш.
  om(17, M, "Kc 9c 4c 2c 7d", ["Ac Qd Qh 8s", "6c 3c Jh Td", "Kd Ks 5h 8h"]),
  // om18 — на столе 5-6-7-8: девятка игрока 1 одна — стрита нет (в холдеме был бы старший); 4-3 игрока 3 — стрит до семёрки.
  om(18, M, "5s 6d 7h 8c Kd", ["9h Ah Ac 2c", "Qs Qc Jd Jh", "4h 3d Ts Tc"]),
  // om19 — делёж: у игроков 1 и 2 одинаковые J-T к A-K-Q стола (стрит до туза); A-K игрока 3 дают только две пары.
  om(19, M, "As Kd Qc 6h 3s", ["Jh Tc 8d 8s", "Jd Th 5c 2c", "Ac Kc 9h 4d"]),
  // om20 — A-2 игрока 1 к 3-4-5 стола — колесо; одиночный король игрока 2 при паре королей стола — только тройка (в холдеме K-K-K-8-8).
  om(20, M, "3c 4d 5h Kc Ks", ["Ah 2s Jd Jc", "Kd 8s 8h Qc", "Qd Qh Ts 9d"]),
  // om21 — три туза на руке игрока 1 — только пара тузов; две пары игрока 2 (Q-T) старше.
  om(21, M, "Td 8c 5s 3h Qd", ["As Ad Ah 6c", "Qs Tc 2d 4c", "Kh 9c 6d 6s"]),
  // om22 — стрит из трёх карт руки не собрать: 7-8-9 игрока 2 к 5-6 стола — в Омахе ничего; тузы игрока 3 — две пары.
  om(22, M, "5c 6d Kh Ks 2c", ["Qs Jd 9h 4c", "7d 8h 9s Jc", "Ad Ac Qh 3s"]),
  // om23 — делёж K-K-J-J-8 у игроков 1 и 2; Q-T-9 игрока 3 — в холдеме стрит до дамы, но это три карты руки: в Омахе ничего.
  om(23, M, "Jc 8d 4s 3h Kc", ["Ks Jd 6c 6h", "Kh Jh 9s 2c", "Qc Td 9d 5s"]),
  // om24 — на столе четыре червы, у игрока 2 одна (дама): флеша нет; две мелкие червы игрока 1 — флеш.
  om(24, M, "Ah 9h 6h 3h Kc", ["2h 4h 8c 8d", "Qh Qs Jd Tc", "Kd Ks 5c 7c"]),

  // ── hard ──
  // om25 — две пары на руке (J-J-9-9) на спаренном столе — только две пары; одна восьмёрка игрока 2 даёт тройку.
  om(25, H, "8s 8d Kc 5h 2c", ["Jh Jc 9h 9c", "8h 3d 4d Qs", "Kd Qd 7c 6c"]),
  // om26 — натс-флеш против второго: A♠5♠ игрока 1 старше K♠Q♠ игрока 2; стрит и сет игрока 3 ниже.
  om(26, H, "Ts 7s 3s Kd 8h", ["As 5s 4c 4h", "Ks Qs Jh Jd", "9c 6d Kh Kc"]),
  // om27 — одна девятка игрока 3 — только 9-9-9 (в холдеме фулл 9-9-9-5-5); 5-2 игрока 1 к 5-5-2 стола — фулл 5-5-5-2-2.
  om(27, H, "9c 9d 5h 5s 2d", ["5c 2c 7d 8d", "As Ah Kh Ks", "9h Kc Qc Jh"]),
  // om28 — каре на столе не играет: A-K игрока 1 — только тройка семёрок; у пар фулл-хаус, дамы игрока 3 старше двоек.
  om(28, H, "7s 7h 7d 7c Kd", ["Ah Kh Qs Js", "2c 2d 3h 4s", "Qd Qc Jh Th"]),
  // om29 — делёж 8-8-8-A-K у игроков 1 и 2; Q-Q игрока 2 в холдеме дали бы фулл 8-8-8-Q-Q, но это три карты руки (8, Q, Q).
  om(29, H, "8d 8h Kc 5s 2c", ["8s As Jd Td", "8c Ad Qs Qh", "Jh Jc 9s 9h"]),
  // om30 — на столе четыре червы: туз червей игрока 1 один — флеша нет; из двух мелких флешей старше Q-9 игрока 3 (Q-8 у игрока 2).
  om(30, H, "Qh 8h 5h 2h 5c", ["Ah Kd Kc 9s", "7h 4h 9d Jc", "9h 3h Jd Td"]),
  // om31 — флеш против фулл-хауса на спаренном столе: карманные семёрки игрока 1 (7-7-7-T-T) бьют натс-флеш игрока 2.
  om(31, H, "Ts Tc 7s 4s 2d", ["7c 7d 3h 3c", "As Ks Qd Jh", "Th 9h 8d 6c"]),
  // om32 — делёж K-K-K-6-6 (по K-6 на руке у игроков 1 и 2); тузы игрока 2 в холдеме дали бы K-K-K-A-A, но к K-K стола идут ровно две карты руки — K и 6 или A-A без короля.
  om(32, H, "Ks Kd 6h 9c 2s", ["Kh 6s Qd Jd", "Kc 6d Ac Ah", "9s 9h 2h 2d"]),
  // om33 — стрит на столе не играет: десятка игрока 1 одна — у него только пара тузов; 4-3 игрока 3 — стрит до семёрки.
  om(33, H, "5c 6d 7h 8s 9c", ["Ts Ah Ad 2c", "Jd Qd 2h 2s", "4h 3s Kc Kd"]),
  // om34 — на столе тройка дам: семёрка игрока 1 — только Q-Q-Q-A-K (в холдеме фулл Q-Q-Q-7-7); карманные четвёрки игрока 2 — фулл.
  om(34, H, "Qs Qd Qh 7c 3d", ["7s Ah Kd Jc", "4c 4h 9d 8d", "Ks Jd Tc 9c"]),
  // om35 — делёж: K-T у игроков 1 и 2 — K-K-T-T-6; тузы игрока 2 не кикер (обе карты руки уже сыграли).
  om(35, H, "Kc Th 6d 4s 2c", ["Kh Td 9s 8s", "Kd Ts Ah Ac", "Qc Qs 9c 8h"]),
  // om36 — у игрока 3 в холдеме фулл J-J-J-8-8, но в Омахе J-8 с руки и J-J стола — только тройка; 6-3 игрока 2 к 5-4-2 — стрит; A-A-K-K игрока 1 — две пары.
  om(36, H, "Jc Jh 5d 4s 2c", ["As Ad Kh Ks", "6h 3d Qc Qd", "Js 9s 8h 8d"]),
];
