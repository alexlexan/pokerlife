// api/src/lib/learn/quiz-deals-razz.ts — razz «Чья рука ниже?» pool; quiz-games.ts grades it (razz.ts: A-5 lowball,
// the five lowest distinct ranks of seven, ace = 1, straights and flushes don't count). No board: each player shows
// all 7 cards at showdown (which three were face down doesn't matter, the quiz shows them all); every hand has ≥ 5
// distinct ranks. Levels as in quiz-deals.ts: easy — the top cards differ plainly (a 7-low against a 9 and a king);
// medium — the ace is one, pairs don't play, four to a wheel is not a low, a 2-3-4-5-6 or A-2-3-4-5 straight is a
// great low, the top or a lower card decides, simple splits; hard — equal top card decided by the second to fifth card, flushes don't hurt, a rough low under a
// smooth one, splits on equal fives. Answers are pinned by hand in quiz-razz.test.ts. Players by position (игрок 1/2/3).
import { deal, E, M, H, type QuizDealSource } from "./quiz-deals";

const rz = (n: number, level: QuizDealSource["level"], holes: [string, string, string]) => deal(n, level, "", holes, "rz");

export const RAZZ_DEALS: QuizDealSource[] = [
  // ── easy ──
  // rz01 — семёрка-лоу игрока 1 (7-6-4-2-A) против девятки и короля.
  rz(1, E, ["As 2h 4c 6d 7h Kc Qs", "2d 3h 5c 8s 9c Js Jd", "4s 5d Tc Jh Kh Kd Ks"]),
  // rz02 — семёрка игрока 2 (7-6-5-2-A) против десятки и валета.
  rz(2, E, ["3d 4h 6c 9s Td Qs Qc", "Ac 2h 5s 6d 7d Qh Js", "2d 4s 8c 9h Jh Kd Qd"]),
  // rz03 — шестёрка игрока 3 (6-5-3-2-A) против девятки и дамы.
  rz(3, E, ["5h 6d 8s 9c Kh Kd Qc", "2s 3c 4d 8h 9d 9h Tc", "Ad 2c 3h 5s 6c Js Td"]),
  // rz04 — восьмёрка игрока 1 (8-5-4-3-A) ниже девятки и десятки.
  rz(4, E, ["Ah 3s 4c 5d 8d Qh Qs", "2d 6s 7c 9h Th Jd Js", "Ac 4h 6d 7s 9d Kc Ks"]),
  // rz05 — шестёрка игрока 2 (6-5-4-2-A) против девятки и валета.
  rz(5, E, ["3d 5h 7s Tc Jc Qs Kd", "Ad 2h 4c 5s 6c Kh Qd", "2s 3c 6d 8h 9d 9c Jh"]),
  // rz06 — семёрка игрока 3 (7-4-3-2-A) против девятки и дамы.
  rz(6, E, ["As 3h 4c 6d 9s Th Td", "4d 5c 7s Qh Ks Kd Jh", "Ad 2h 3c 4s 7h 8c 8d"]),
  // rz07 — восьмёрка игрока 1 (8-7-5-3-2) ниже десятки и валета.
  rz(7, E, ["2d 3h 5s 7c 8s Kc Kd", "Ad 4h 6c 9s Th Qs Jc", "3s 4c 6h 8d Qd Ks Jh"]),
  // rz08 — семёрка игрока 2 (7-6-4-3-A) против девятки и валета.
  rz(8, E, ["5d 7h 9s Tc Js Jd Qc", "Ad 3h 4s 6c 7c 9d Kh", "2s 4c 5h 8d 9h Kd Qs"]),
  // rz09 — восьмёрка игрока 3 (8-5-4-3-2) против девятки и валета.
  rz(9, E, ["Ah 2d 6c 8s 9s Qd Qh", "3s 4c 7d Th Jd Ks Kc", "2h 3d 4s 5c 8h Js Tc"]),
  // rz10 — шестёрка игрока 1 (6-5-4-3-A) против девятки и десятки.
  rz(10, E, ["Ah 3c 4s 5d 6d Qc Kh", "2d 7h 8c 9s Tc Ts Jh", "Ad 2s 5c 8h 9d Kc Ks"]),
  // rz11 — семёрка игрока 2 (7-5-3-2-A) против девятки и дамы.
  rz(11, E, ["4c 6s 9h Jd Qs Kd Kh", "Ac 2h 3s 5d 7c Ts Th", "3d 5h 6c 8s 9d 9s Qh"]),
  // rz12 — восьмёрка игрока 3 (8-6-3-2-A) против десятки и дамы.
  rz(12, E, ["2d 4h 7s 9c Th Jd Qs", "Ah 6s 8c Js Qd Kh Kd", "As 2h 3c 6d 8s Kc Qh"]),

  // ── medium ──
  // rz13 — туз — единица: A-2-3-4-7 игрока 1 ниже 2-3-4-5-8 игрока 2.
  rz(13, M, ["Ad 2h 3s 4c 7h Kd Kc", "2d 3c 4h 5s 8s Qd Jh", "3d 5c 6s 9h 9s Tc Kh"]),
  // rz14 — пары не идут в лоу: у игрока 1 шесть мелких карт, но парных — только J-4-3-2-A; девятка игрока 2 ниже.
  rz(14, M, ["Ah 2c 2d 3s 3h 4d Js", "2s 4c 5d 6h 9d Ks Qc", "3d 5c 7h 8s Tc Qh Kd"]),
  // rz15 — стрит 5-4-3-2-A игрока 3 — лучшая рука в раззе, а не стрит.
  rz(15, M, ["Ad 2c 3h 4s 6h Js Tc", "2s 3d 4h 6c 7d 9c 9h", "As 2h 3c 4d 5h Kc Qd"]),
  // rz16 — туз — единица: у игроков 1 и 2 по 8-6, решает третья карта — 3 у игрока 2 (8-6-3-2-A) против 4 у игрока 1 (8-6-4-3-2).
  rz(16, M, ["2c 3s 4h 6d 8d Kh Kc", "Ah 2d 3c 6s 8s Qc Jd", "Ad 5c 7h 8h 9s Td Tc"]),
  // rz17 — пары не идут в лоу: парные мелкие карты игроков 1 и 3 дают девятку и валета; 8-7-4-3-2 игрока 2 ниже.
  rz(17, M, ["Ac As 3d 3h 5c 6d 9h", "2d 3c 4h 7s 8h Ks Qd", "2c 2s 4d 4s 6h 7c Jd"]),
  // rz18 — стрит 2-3-4-5-6 игрока 1 в раззе — шестёрка-лоу, он ниже 7-6-4-3-A игрока 2.
  rz(18, M, ["2h 3s 4c 5d 6d Ks Qc", "As 3d 4h 6c 7c Js Jh", "Ac 2d 5s 7h 8h 8s 9d"]),
  // rz19 — делёж: у игроков 1 и 2 одинаковые 8-6-4-2-A, лишние карты не играют.
  rz(19, M, ["As 2c 4h 6d 8c Kh Ks", "Ac 2s 4d 6h 8d Qc Qs", "3s 5d 7c 9h Ts Jd Jh"]),
  // rz20 — пары не мешают: игрок 1 пропускает парные пятёрку и семёрку — 7-5-3-2-A, это ниже 7-6-4-3-2.
  rz(20, M, ["Ah 2d 3c 5s 5d 7s 7h", "2h 3s 4c 6d 7c Qs Kd", "As 4d 5h 6c 8c Js Jh"]),
  // rz21 — решает старшая карта: 8-7-3-2-A игрока 3 (тузы и двойки парные — не мешают) ниже 9-5-4-3-2 игрока 1.
  rz(21, M, ["2d 3c 4s 5h 9c Ks Qd", "Ac 4h 6d 9s Tc Jd Js", "As Ah 2c 2h 3d 7s 8h"]),
  // rz22 — делёж: у игроков 1 и 3 по колесу 5-4-3-2-A.
  rz(22, M, ["Ad 2h 3s 4c 5c Qh Qd", "2s 3d 6h 7c 8s Kh Tc", "Ac 2d 3h 4s 5s Jc Jh"]),
  // rz23 — четыре карты к колесу — ещё не лоу: у игрока 1 пятая карта — дама (Q-4-3-2-A); 8-5-3-2-A игрока 2 ниже.
  rz(23, M, ["Ad 2h 3s 4c Qd Kd Jh", "Ac 2s 3d 5h 8s 9c Tc", "2d 4h 6c 7s Ts Jd Qc"]),
  // rz24 — туз — единица: 8-5-4-2-A игрока 3 ниже 8-5-4-3-2 игрока 1 (решает четвёртая карта).
  rz(24, M, ["2d 3c 4s 5h 8c Ks Jh", "3d 4c 6h 7s 9s Th Tc", "Ad 2h 4h 5c 8s Kd Qc"]),

  // ── hard ──
  // rz25 — 8-6-4-3-2 игрока 2 ниже 8-7-3-2-A игрока 1: решает вторая карта, а не туз внизу.
  rz(25, H, ["8c 7d 3s 2h Ac Kd Qh", "8s 6h 4c 3d 2d Jc Jh", "9h 5c 4s 3h Ad Tc Td"]),
  // rz26 — флеш не мешает: у игрока 1 пять черв, его 7-6-4-2-A — лучшая рука.
  rz(26, H, ["Ah 2h 4h 6h 7h 9d Ks", "Ad 3s 4c 6d 8h Qc Qs", "2s 3h 5d 7c 8d Js Tc"]),
  // rz27 — делёж: у игроков 1 и 2 одинаковые 7-5-4-3-A (лишние девятки и K-Q не играют); 7-6 игрока 3 выше.
  rz(27, H, ["7d 5h 4c 3s 9h 9c As", "Ad 3h 4s 5c 7s Kd Qc", "7c 6d 4h 3c 2s 8d 8h"]),
  // rz28 — 7-6 у игроков 1 и 3, решает третья карта: 7-6-4-3-2 игрока 3 ниже 7-6-5-2-A игрока 1.
  rz(28, H, ["7h 6d 5s 2c Ah Kd Kc", "8c 4s 3d 2h Ad Qc Jh", "7d 6h 4c 3s 2d Ks Qh"]),
  // rz29 — стрит-флеш 2-6 треф у игрока 1 — в раззе просто 6-5-4-3-2, и это ниже 7-4-3-2-A.
  rz(29, H, ["2c 3c 4c 5c 6c 9d Kh", "Ac 2h 3d 4s 7c Js Qh", "As 3h 5d 6s 7h Tc Td"]),
  // rz30 — делёж 8-6-3-2-A у игроков 2 и 3; у игрока 1 те же карты, но вторая — семёрка.
  rz(30, H, ["As 2d 3c 7h 8h Ks Kc", "Ad 2c 3s 6h 8s Jc Jd", "Ah 2s 3d 6c 8c Qd Kh"]),
  // rz31 — 8-6-4-3 у игроков 1 и 2, решает пятая карта: туз игрока 1 ниже двойки.
  rz(31, H, ["Ac 3d 4s 6h 8c Qh Js", "8s 6c 4d 3h 2s Kh Kd", "8h 7c 2d 3s Ah Ks Kc"]),
  // rz32 — делёж: флеш игрока 1 не мешает — 7-6-5-3-A, как у игрока 2.
  rz(32, H, ["Ah 3h 5h 6h 7h Kd Qs", "As 3c 5d 6s 7c Jh Jd", "Ad 2h 4s 6c 8c 9h Ts"]),
  // rz33 — решает старшая карта: грубая 8-7-6-5-A игрока 2 ниже 9-6-4-3-2 и 9-5-4-3-A.
  rz(33, H, ["2s 2d 2h 3c 4c 6s 9h", "As 5c 6h 7d 8h Kc Ks", "Ad 3s 4h 5s 9c 9d Jc"]),
  // rz34 — 7-5 у игроков 2 и 3, решает третья карта: 7-5-3-2-A игрока 3 ниже 7-5-4-2-A.
  rz(34, H, ["Ad 3s 4c 6h 6s Tc Td", "Ah 2s 4d 5c 7h Kd Qs", "As 2c 3h 5d 7c 9s 9d"]),
  // rz35 — стрит 4-5-6-7-8 игрока 3 — грубая восьмёрка: при равных 8-7 решает третья карта, 8-7-3-2-A игрока 2 ниже; девятка игрока 1 выше обоих.
  rz(35, H, ["9h 2c 3h 4s 5d Qd Qc", "Ad 2s 3c 7c 8d Qh Js", "4d 5h 6s 7h 8c Ks Kd"]),
  // rz36 — две пары не мешают: A-A-2-2 игрока 2 дают 8-6-4-2-A, это ниже 8-7-3-2-A игрока 1.
  rz(36, H, ["Ad 2h 3c 7s 8d 8c 9s", "Ac As 2d 2c 4h 6h 8s", "3d 3h 5c 5s 6s 7c 8h"]),
];
