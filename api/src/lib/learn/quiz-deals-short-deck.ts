// api/src/lib/learn/quiz-deals-short-deck.ts — short deck «Кто выиграл?» pool; quiz-games.ts grades it with
// SHORT_DECK_RULES (hands.ts): 36 cards 6–A, flush above full house, A-6-7-8-9 the lowest straight, straight above
// trips. Rooms disagree on straight vs trips, so no deal here is decided by it (quiz-short-deck.test.ts checks).
// Levels as in quiz-deals.ts: easy — plainly different categories, as in hold'em; medium — flush vs full house,
// A-6-7-8-9 vs high card / pair / two pair, A-6-7-8-9 vs 6-T and vs broadway, simple splits; hard — flush vs full house on paired
// boards, a flush still below quads, A-6-7-8-9 of one suit above quads, full house vs full house, set vs set,
// flushes by a lower card, splits on the board.
// Answers are pinned by hand in quiz-short-deck.test.ts. Comments name players by position (игрок 1/2/3).
import { deal, E, M, H, type QuizDealSource } from "./quiz-deals";

const sd = (n: number, level: QuizDealSource["level"], board: string, holes: [string, string, string]) =>
  deal(n, level, board, holes, "sd");

export const SHORT_DECK_DEALS: QuizDealSource[] = [
  // ── easy ──
  // sd01 — сет против пары: карманные девятки игрока 2; пары королей и валетов ниже.
  sd(1, E, "Kd 9s 7c 6h Js", ["Kc Qh", "9h 9c", "Ad Jc"]),
  // sd02 — флеш против стрита: две червы игрока 2 к трём червам стола; стрит до туза игрока 3 ниже.
  sd(2, E, "Ah Th 7h Kc 6d", ["Ac Kd", "Qh 8h", "Js Qs"]),
  // sd03 — фулл-хаус против двух пар: карманные девятки игрока 1 + дамы стола (9-9-9-Q-Q).
  sd(3, E, "Qc Qd 9h 7s 6c", ["9c 9d", "As Ks", "Jh Js"]),
  // sd04 — стрит против двух пар: K-Q игрока 1 к J-T-9 стола; тузы и шестёрки игрока 3 ниже.
  sd(4, E, "Jd Tc 9s 6h 6d", ["Kh Qs", "Jc 9h", "As Ac"]),
  // sd05 — каре против фулл-хауса: карманные десятки игрока 3 + две десятки стола.
  sd(5, E, "Td Tc 8h 8s Kh", ["8d Ad", "Kc Qc", "Ts Th"]),
  // sd06 — пара против пары: туз игрока 3 спарился с тузом стола; у игрока 2 пара валетов.
  sd(6, E, "Ad Jh 9c 7s 6d", ["Kd Qd", "Jd Tc", "Ac Kh"]),
  // sd07 — флеш против сета: A♠T♠ игрока 1 к трём пикам стола; сет королей ниже.
  sd(7, E, "Qs 9s 7s Kd 6c", ["As Ts", "Kh Kc", "Qd Jh"]),
  // sd08 — две пары против пары: K-J игрока 2 спарились со столом; пара тузов игрока 3 ниже.
  sd(8, E, "Kh Jd 8c 7s 6h", ["Ah Qd", "Kc Jc", "As Ac"]),
  // sd09 — сет против двух пар: карманные восьмёрки игрока 3; короли и десятки игрока 2 ниже.
  sd(9, E, "Ac Td 8h 7h Kc", ["Ah Qs", "Kd Ts", "8d 8s"]),
  // sd10 — стрит против двух пар: K-T игрока 1 к Q-J-9 стола; тузы и шестёрки игрока 2 ниже.
  sd(10, E, "Qh Jc 9d 6s 6c", ["Kc Ts", "Ad Ah", "Jd 7d"]),
  // sd11 — фулл-хаус против стрита: десятки игрока 2 (T-T-T-9-9) старше стрита до дамы игрока 1.
  sd(11, E, "9h 9c Td Jc 6s", ["Qd 8d", "Tc Ts", "Ah Kh"]),
  // sd12 — тройка против двух пар: король игрока 3 к паре королей стола; тузы и дамы с королями ниже.
  sd(12, E, "Kc Ks 8d 7h Ad", ["Ah Qc", "Qh Qs", "Kd Jh"]),

  // ── medium ──
  // sd13 — флеш старше фулл-хауса: A♥6♥ игрока 1 бьют валетов фулл игрока 2.
  sd(13, M, "Kh Kd 9h 7h Jc", ["Ah 6h", "Js Jd", "Kc Qs"]),
  // sd14 — A-6-7-8-9 — стрит: туз и шестёрка игрока 3 к 9-8-7 стола бьют пары королей и тузов.
  sd(14, M, "9c 8d 7s Kh Qc", ["Kc Jd", "As Ah", "Ad 6h"]),
  // sd15 — A-6-7-8-9 младше 6-7-8-9-T: десятка игрока 2 старше туза игрока 1.
  sd(15, M, "9s 8h 7d Kc Qh", ["Ac 6c", "Td 6s", "Kd Qd"]),
  // sd16 — флеш старше фулл-хауса: K♠9♠ игрока 2 бьют тузов фулл игрока 1.
  sd(16, M, "Ts Tc 8s 6s Ad", ["Ah Ac", "Ks 9s", "Th Qd"]),
  // sd17 — A-6-7-8-9 со стола: туз стола + 9-6 игрока 3 — стрит, он старше пар дам и валетов.
  sd(17, M, "Ah 7c 8s Qd Jh", ["Qs Ks", "Jd Tc", "9d 6d"]),
  // sd18 — A-6-7-8-9 против двух пар: 9-6 игрока 1 к A-8-7 стола; тузы и короли игрока 2 ниже.
  sd(18, M, "Ac 8d 7h Kc Ks", ["9s 6c", "Ah Qd", "8h 7s"]),
  // sd19 — делёж: K-9 у игроков 1 и 2 — одинаковый стрит до короля.
  sd(19, M, "Qh Jd Th 7c 6s", ["Ks 9c", "Kd 9h", "Ac Jc"]),
  // sd20 — туз стола + 9-6 игрока 3 — A-6-7-8-9 (в холдеме это не стрит, и выиграли бы тузы с королями игрока 1).
  sd(20, M, "Ah 8d 7c Ks Js", ["Ad Kd", "Jc Tc", "9c 6d"]),
  // sd21 — флеш старше фулл-хауса: K♠Q♠ игрока 1 бьют T-T-T-A-A игрока 3 и тройку тузов игрока 2.
  sd(21, M, "As Ad Ts 8s 7c", ["Ks Qs", "Ac Kd", "Tc Th"]),
  // sd22 — делёж: у игроков 1 и 2 валет — A-K-Q-J-9, вторая карта руки не играет; десятка игрока 3 ниже.
  sd(22, M, "Ah Kc Qd 9s 7h", ["Jc 6c", "Jd 8h", "Td 6d"]),
  // sd23 — туз играет с обеих сторон: J-T игрока 2 — стрит до туза, 7-6 игрока 1 — A-6-7-8-9, самый младший.
  sd(23, M, "Ad 9h 8s Kc Qh", ["7c 6c", "Jh Ts", "Ac Qd"]),
  // sd24 — делёж: A-8 у игроков 1 и 3 — оба A-6-7-8-9; пара дам игрока 2 ниже.
  sd(24, M, "9d 7s 6c Qh Jd", ["Ac 8h", "Qs Ts", "As 8d"]),

  // ── hard ──
  // sd25 — фулл против фулла: решает тройка — K-K-K-8-8 игрока 3 старше 8-8-8-K-K и 6-6-6-K-K.
  sd(25, H, "Ks Kd 8h 8c 6s", ["8s Ad", "6d 6h", "Kh 7d"]),
  // sd26 — 6-7-8-9 на столе: десятка игрока 3 даёт стрит старше A-6-7-8-9 игрока 2.
  sd(26, H, "9c 8h 7s 6d Kc", ["Jc Js", "Ad Kd", "Tc Qh"]),
  // sd27 — делёж стритом на столе: туз (A-6-7-8-9) младше стрита стола, пары и две пары не помогают.
  sd(27, H, "Tc 9d 8h 7s 6c", ["Ah Ac", "Kd Qs", "9h 6h"]),
  // sd28 — флеш старше фулл-хауса, но не каре: валеты игрока 2 (каре) бьют флеш игрока 1.
  sd(28, H, "Js Jh 9s 7s Ad", ["As Ks", "Jd Jc", "Ah Ac"]),
  // sd29 — сет против сета: дамы игрока 1 старше валетов игрока 3; 9-8 игрока 2 к 7-6 — без туза и десятки не стрит.
  sd(29, H, "Qd Jc 7h 6s Kd", ["Qs Qh", "9h 8d", "Js Jh"]),
  // sd30 — делёж флешем на столе: ни тузы, ни тройки королей и дам не бьют флеш.
  sd(30, H, "Kh Qh 9h 7h 6h", ["Ad Ac", "Kc Ks", "Qd Qs"]),
  // sd31 — флеш против двух фулл-хаусов на дважды спаренном столе: A♠7♠ игрока 3 старше обоих.
  sd(31, H, "Ts Td 6s 6h Js", ["Jh Jd", "Tc 6c", "As 7s"]),
  // sd32 — A-6-7-8-9 одной масти — стрит-флеш, он старше каре: A♣6♣ игрока 1 бьют каре девяток игрока 3 (в холдеме это просто флеш).
  sd(32, H, "9c 8c 7c 9d Kd", ["Ac 6c", "Kc Qc", "9s 9h"]),
  // sd33 — два флеша и фулл: флеш с тузом (игрок 2) старше флеша с королём (игрок 3); фулл игрока 1 ниже обоих.
  sd(33, H, "Ks 9s 7s 7d Jh", ["Kd Kh", "As 6s", "Qs Ts"]),
  // sd34 — на столе K-K-9-9: карманные семёрки и восьмёрки обесценены (ниже девяток), решает кикер — туз игрока 1.
  sd(34, H, "Ks Kd 9h 9c 6s", ["Ah 7h", "7c 7s", "8d 8c"]),
  // sd35 — два флеша с A-K на столе: решает третья карта — дама игрока 2 старше валета игрока 1.
  sd(35, H, "As Ks 9s 7d 6d", ["Js Ts", "Qs 8s", "Ad Ah"]),
  // sd36 — флеш против фулл-хауса на спаренном столе: A♦Q♦ игрока 1 бьют T-T-T-K-K игрока 2; стрит игрока 3 ниже.
  sd(36, H, "Td Tc 9d 7d Ks", ["Ad Qd", "Ts Kd", "6d 8c"]),
];
