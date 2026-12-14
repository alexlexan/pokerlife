// api/src/lib/learn/quiz-deals-omaha-hi-lo.ts — Omaha hi-lo «Кто что забирает?» pool; quiz-games.ts grades it in two
// steps: the hi (omaha.ts omahaBest) and the eight-or-better low (omahaLow), both of exactly two hole cards and three
// board cards. 4 hole cards + 5 board cards, as in Omaha. Filled in by the pool task; empty until then.
import type { QuizDealSource } from "./quiz-deals";

export const OMAHA_HI_LO_DEALS: QuizDealSource[] = [];
