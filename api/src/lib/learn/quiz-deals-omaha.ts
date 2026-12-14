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
  // om14 — на столе четыре карты стрита, у игроков 2 и 3 по одной нужной карте: стрита нет; сет валетов игрока 1.
  om(14, M, "9s Th Jd Qc 4h", ["Jh Jc 7d 6c", "Ks 2c 2d 3s", "Kh 8c 5d 5s"]),
  // om15 — три семёрки на руке игрока 1 — это только пара (с руки играют две); пара королей игрока 2 старше.
  om(15, M, "Kd 8s 4c 2h Jc", ["7h 7d 7c As", "Ks Qh 3d 5s", "Jh Th 9d 6c"]),
  // om16 — у всех пара дам, кикер — вторая карта руки: туз игрока 3 старше короля и валета.
  om(16, M, "Qs 9d 6h 3c 2s", ["Qh Kc 8d 7c", "Qd Jh Th 4c", "Qc As Td 5h"]),
  // om17 — туз треф игрока 1 один: флеша нет; у игрока 3 две мелкие трефы — флеш, он старше сета королей.
  om(17, M, "Kc 9c 4c 7d 2s", ["Ac Qd Qh 8s", "Kd Ks 5h 8h", "6c 3c Jh Td"]),
  // om18 — 5-6-7-8 на столе: девятка игрока 1 одна — стрита нет; стрит игрока 3 (T-9) старше стрита игрока 2 (4-3).
  om(18, M, "5s 6d 7h 8c Kd", ["9h Ah Ac 2c", "4h 3d Qs Qc", "9s Ts Jd Jh"]),
  // om19 — делёж: у игроков 1 и 2 одинаковые J-T к A-K-Q стола (стрит до туза); A-K игрока 3 дают только две пары.
  om(19, M, "As Kd Qc 6h 3s", ["Jh Tc 8d 8s", "Jd Th 5c 2c", "Ac Kc 9h 4d"]),
  // om20 — оба флеша из двух черв на руке: дама игрока 1 старше (Q-J-8-7-3 против J-T-9-8-3 у игрока 2).
  om(20, M, "Jh 8h 3h Ks 5d", ["Qh 7h 6c 6d", "Th 9h Ad Ac", "Kd Kc 4c 2s"]),
  // om21 — три туза на руке игрока 1 — только пара тузов; две пары игрока 2 (Q-T) старше.
  om(21, M, "Td 8c 5s 3h Qd", ["As Ad Ah 6c", "Qs Tc 2d 4c", "Kh 9c 6d 6s"]),
  // om22 — короли и девятки у игроков 1 и 2, кикер — вторая карта руки: дама игрока 1 старше валета.
  om(22, M, "9s 9h 6c Kd 2c", ["Ks Qc 8d 7h", "Kc Jh Td 3d", "Qd Qh 5s 4h"]),
  // om23 — делёж: K-J у игроков 1 и 2 дают одинаковые K-K-J-J-8; у игрока 3 ничего.
  om(23, M, "Jc 8d 4s 3h Kc", ["Ks Jd 6c 6h", "Kh Jh 9s 2c", "Qc Td 9d 5s"]),
  // om24 — на столе четыре червы, у игрока 2 одна (дама): флеша нет; две мелкие червы игрока 1 — флеш.
  om(24, M, "Ah 9h 6h 3h Kc", ["2h 4h 8c 8d", "Qh Qs Jd Tc", "Kd Ks 5c 7c"]),

  // ── hard ──
  // om25 — две пары на руке (J-J-9-9) на спаренном столе — только две пары; одна восьмёрка игрока 2 даёт тройку.
  om(25, H, "8s 8d Kc 5h 2c", ["Jh Jc 9h 9c", "8h 3d 4d Qs", "Kd Qd 7c 6c"]),
  // om26 — натс-флеш против второго: A♠5♠ игрока 1 старше K♠Q♠ игрока 2; стрит и сет игрока 3 ниже.
  om(26, H, "Ts 7s 3s Kd 8h", ["As 5s 4c 4h", "Ks Qs Jh Jd", "9c 6d Kh Kc"]),
  // om27 — две пары стола не играют (со стола только три карты): A-A игрока 3 — две пары; одна пятёрка игрока 1 — тройка.
  om(27, H, "9c 9d 5h 5s 2d", ["5c Jh Tc 8c", "Qh Qc 7d 6d", "Ac Ad Kh Ks"]),
  // om28 — каре на столе не играет: A-K игрока 1 — только тройка семёрок; у пар фулл-хаус, дамы игрока 3 старше двоек.
  om(28, H, "7s 7h 7d 7c Kd", ["Ah Kh Qs Js", "2c 2d 3h 4s", "Qd Qc Jh Th"]),
  // om29 — делёж: у игроков 1 и 2 одинаковые Q-T — стрит до дамы, туз и король игрока 2 не помогают; сет игрока 3 ниже.
  om(29, H, "Jd 9c 8h 3s 2c", ["Qs Th 5d 5c", "Qc Td Ah Kh", "Js Jh 7c 6c"]),
  // om30 — туз червей игрока 1 один — флеша нет; флеш с королём (игрок 3) старше флеша с десяткой (игрок 2).
  om(30, H, "Qh 8h 5h 5c Jd", ["Ah 2s Kd Kc", "Th 4h Jc 7c", "Kh 3h 9s 9d"]),
  // om31 — флеш против фулл-хауса на спаренном столе: карманные семёрки игрока 1 (7-7-7-T-T) бьют натс-флеш игрока 2.
  om(31, H, "Ts Tc 7s 4s 2d", ["7c 7d 3h 3c", "As Ks Qd Jh", "Th 9h 8d 6c"]),
  // om32 — делёж фулл-хаусом K-K-K-6-6 (по K-6 на руке у игроков 1 и 2); 9-9-9-K-K игрока 3 младше.
  om(32, H, "Ks Kd 6h 9c 2s", ["Kh 6s Qd Jd", "Kc 6d Ac Ah", "9s 9h 2h 2d"]),
  // om33 — стрит на столе не играет: десятка игрока 1 одна — у него только пара тузов; 4-3 игрока 3 — стрит до семёрки.
  om(33, H, "5c 6d 7h 8s 9c", ["Ts Ah Ad 2c", "Jd Qd 2h 2s", "4h 3s Kc Kd"]),
  // om34 — фулл против фулла: Q-8 игрока 1 дают Q-Q-Q-8-8, карманные тройки игрока 2 — только 3-3-3-Q-Q.
  om(34, H, "Qs Qd 8c 8h 3s", ["Qh 8s Kd Kc", "As Ah 3c 3d", "Kh Ks Jc Tc"]),
  // om35 — делёж: K-T у игроков 1 и 2 — K-K-T-T-6; тузы игрока 2 не кикер (обе карты руки уже сыграли).
  om(35, H, "Kc Th 6d 4s 2c", ["Kh Td 9s 8s", "Kd Ts Ah Ac", "Qc Qs 9c 8h"]),
  // om36 — тузы и короли на руке игрока 1 при спаренном столе — две пары; 6-3 игрока 2 к 5-4-2 — стрит, он старше тройки валетов.
  om(36, H, "Jc Jh 5d 4s 2c", ["As Ad Kh Ks", "6h 3d Qc Qd", "Js 9s 8h 8d"]),
];
