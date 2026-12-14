// api/src/lib/learn/quiz-deals-stud.ts — seven-card stud «Кто ходит первым?» pool; quiz-games.ts grades it (stud.ts:
// on third street the lowest door card brings in, from fourth street the best open hand acts first). Only the open
// cards (1–4, the street = 2 + their number; the two down cards are backs on the screen), no board, no markers
// (studDeal). Filled in by the pool task; empty until then.
import type { QuizDealSource } from "./quiz-deals";

export const STUD_DEALS: QuizDealSource[] = [];
