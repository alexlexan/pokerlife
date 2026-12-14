// api/src/lib/learn/quiz-deals-stud.ts — seven-card stud «Кто ходит первым?» pool; quiz-games.ts grades it (stud.ts:
// on third street the lowest door card brings in, from fourth street the best open hand acts first). Only the open
// cards (1–4, the street = 2 + their number; the two down cards are backs on the screen), no board, no markers
// (studDeal). st01–st18 — third street (one open card), st19–st36 — later streets (2, 3, 4 open cards, six each).
// Levels: easy — the low door card in plain sight, a pair against offsuit high cards; medium — an ace among the door
// cards (it is high, not low), close cards, two pair over a pair of aces, trips over two pair, high card decided by
// the second or third card; hard — equal door ranks decided by the suit (♣ < ♦ < ♥ < ♠; a suit remap can move the
// bring-in, quiz.ts recomputes it), equal pairs decided by a kicker, four suited or four in a row that is only high
// card. Never two equal open hands. Answers are pinned by hand in quiz-stud.test.ts. Players by position (игрок 1/2/3).
import { studDeal, E, M, H, type QuizDealSource } from "./quiz-deals";

export const STUD_DEALS: QuizDealSource[] = [
  // ── third street, easy ──
  // st01 — младшая открытая 2 у игрока 2 (против 9 и K): он платит бринг-ин.
  studDeal(1, E, ["9d", "2h", "Kc"]),
  // st02 — тройка игрока 1 ниже восьмёрки и валета.
  studDeal(2, E, ["3s", "Jd", "8c"]),
  // st03 — четвёрка игрока 3 ниже десятки и дамы.
  studDeal(3, E, ["Qh", "Td", "4c"]),
  // st04 — двойка игрока 1 против семёрки и короля.
  studDeal(4, E, ["2c", "7s", "Kh"]),
  // st05 — тройка игрока 2 против валета и девятки.
  studDeal(5, E, ["Jc", "3d", "9s"]),
  // st06 — двойка игрока 3 против восьмёрки и дамы.
  studDeal(6, E, ["8h", "Qs", "2d"]),
  // ── third street, medium ──
  // st07 — туз старший: младшая из A, K, Q — дама игрока 3 (а не туз игрока 1).
  studDeal(7, M, ["As", "Kd", "Qc"]),
  // st08 — туз старший: младшая из T, A, J — десятка игрока 1.
  studDeal(8, M, ["Th", "Ac", "Jd"]),
  // st09 — тройка игрока 2 ниже четвёрки; туз игрока 3 — старшая карта, не младшая.
  studDeal(9, M, ["4h", "3c", "Ah"]),
  // st10 — пятёрка игрока 3 ниже шестёрки; туз игрока 1 старший.
  studDeal(10, M, ["Ad", "6s", "5c"]),
  // st11 — близкие карты: пятёрка игрока 2 ниже шестёрки игрока 1.
  studDeal(11, M, ["6c", "5s", "Jh"]),
  // st12 — туз старший: младшая из Q, K, A — дама игрока 1.
  studDeal(12, M, ["Qs", "Kd", "Ah"]),
  // ── third street, hard: equal door ranks, the suit decides (♣ < ♦ < ♥ < ♠) ──
  // st13 — две двойки: 2♣ игрока 2 ниже 2♦ игрока 1.
  studDeal(13, H, ["2d", "2c", "9h"]),
  // st14 — две тройки: 3♦ игрока 3 ниже 3♥ игрока 1.
  studDeal(14, H, ["3h", "Ks", "3d"]),
  // st15 — две четвёрки: 4♥ игрока 2 ниже 4♠ игрока 1.
  studDeal(15, H, ["4s", "4h", "Jc"]),
  // st16 — две пятёрки: 5♣ игрока 1 ниже 5♠ игрока 3.
  studDeal(16, H, ["5c", "Qd", "5s"]),
  // st17 — две семёрки (туз игрока 2 старший): 7♣ игрока 3 ниже 7♥ игрока 1.
  studDeal(17, H, ["7h", "Ad", "7c"]),
  // st18 — две шестёрки: 6♦ игрока 1 ниже 6♠ игрока 2.
  studDeal(18, H, ["6d", "6s", "Tc"]),
  // ── later streets, easy: a pair against high cards ──
  // st19 — пара дам игрока 1 сильнее A-K и 7-4 без пары: он ходит первым.
  studDeal(19, E, ["Qs Qd", "As Kh", "7c 4d"]),
  // st20 — пара восьмёрок игрока 2 против A-J и K-6.
  studDeal(20, E, ["Ah Jd", "8c 8s", "Kd 6h"]),
  // st21 — пара валетов игрока 3 против 9-5-2 и K-Q-7.
  studDeal(21, E, ["9h 5c 2d", "Kc Qs 7h", "Jh Jc 4s"]),
  // st22 — пара десяток игрока 1 против A-9-6 и K-8-5.
  studDeal(22, E, ["Td Tc 3h", "Ac 9s 6d", "Kh 8c 5s"]),
  // st23 — пара шестёрок игрока 2 против A-Q-9-4 и K-J-8-3.
  studDeal(23, E, ["As Qd 9c 4h", "6s 6h Kd 2c", "Ks Jc 8d 3s"]),
  // st24 — пара четвёрок игрока 3 против Q-T-7-3 и J-9-5-2.
  studDeal(24, E, ["Qc Th 7s 3d", "Jd 9c 5h 2s", "4c 4d Ah 8s"]),
  // ── later streets, medium ──
  // st25 — две пары игрока 2 (пятёрки и тройки) сильнее пары тузов игрока 1.
  studDeal(25, M, ["As Ad Kc 7h", "5c 5d 3h 3s", "Qs Jh 9d 2c"]),
  // st26 — тройка девяток игрока 1 сильнее двух пар игрока 2 (короли и восьмёрки).
  studDeal(26, M, ["9d 9h 9c Ts", "Kh Ks 8d 8c", "Ac Qd 6h 2s"]),
  // st27 — тройка шестёрок игрока 2 сильнее пары тузов игрока 3.
  studDeal(27, M, ["4h 7c Jd", "6s 6d 6c", "Ah As Kd"]),
  // st28 — без пар; два короля: K-9 игрока 2 выше K-5 игрока 1 (решает вторая карта).
  studDeal(28, M, ["Ks 5d", "Kd 9c", "Qh Jh"]),
  // st29 — без пар; A-T-7 игрока 3 выше A-T-4 игрока 2 (решает третья карта).
  studDeal(29, M, ["Kc Qs Jd", "Ah Td 4c", "Ad Th 7s"]),
  // st30 — без пар; A-8 игрока 1 выше A-3 игрока 2 (решает вторая карта).
  studDeal(30, M, ["As 8d", "Ah 3c", "Qd Js"]),
  // ── later streets, hard ──
  // st31 — без пар, три валета: J-T игрока 2 выше J-9 и J-8 (решает вторая карта).
  studDeal(31, H, ["Jd 9s", "Jh Tc", "Js 8h"]),
  // st32 — маленькая пара троек игрока 1 сильнее A-K и A-Q без пары.
  studDeal(32, H, ["3d 3c", "Ac Kd", "As Qh"]),
  // st33 — у двоих по паре восьмёрок: кикер K игрока 3 выше дамы игрока 2.
  studDeal(33, H, ["Ac Jh 6d", "8h 8s Qd", "8c 8d Ks"]),
  // st34 — у двоих по паре четвёрок: кикер Q игрока 2 выше валета игрока 1.
  studDeal(34, H, ["Jc 4d 4h", "Qs 4c 4s", "Ah Kd 9c"]),
  // st35 — четыре червы игрока 1 (A-K-Q-9) — не флеш, просто старшая карта; первой ходит пара семёрок игрока 2.
  studDeal(35, H, ["Ah Kh Qh 9h", "7c 7d 3s 2c", "Jd Ts 6c 4s"]),
  // st36 — 8-7-6-5 игрока 1 — не стрит, старшая карта; у двоих по паре дам с девяткой, решает последний кикер: 5 игрока 3
  // выше 4 игрока 2.
  studDeal(36, H, ["8s 7h 6d 5c", "Qh Qc 9d 4s", "Qs Qd 9c 5h"]),
];
