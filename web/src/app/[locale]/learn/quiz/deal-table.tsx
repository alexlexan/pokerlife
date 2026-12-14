"use client";

// The deal as the quiz shows it, by game: hold'em and short deck — the PokerTable (short deck with a plaque of its
// rankings above); Omaha and Omaha hi-lo — the same table with four fanned hole cards per seat; razz — three rows of
// seven cards, stud — three rows of two backs and the open cards (razz-rows.tsx). Card states after the answer:
// lib/learn/quiz-cards.ts.
import { useLocale, useTranslations } from "next-intl";
import type { RefObject } from "react";
import { PokerTable } from "@/components/learn/poker-table";
import type { Seat } from "@/content/learn/types";
import { dealCards, lowLabel, studLabel } from "@/lib/learn/quiz-cards";
import { stepHandLine } from "@/lib/learn/quiz-result";
import type { QuizGame } from "@/lib/learn/quiz-games";
import type { QuizDeal } from "@/types/api";
import { RazzRows } from "./razz-rows";

/** The table's margins leave room for the seats above and below the oval (useTableFit reads them). */
const TABLE_MARGINS = "mt-[52px] mb-[50px] md:mt-[58px] md:mb-[62px] short:mt-[46px] short:mb-[44px]";

/** Below this table width the full-size seats reach the board: the table takes the compact (short-screen) sizes. */
const COMPACT_BELOW = 520;

type DealTableProps = {
  game: QuizGame;
  deal: QuizDeal;
  reveal: boolean;
  onAnswer: (i: 0 | 1 | 2) => void;
  /** useTableFit: the wrapper it measures, and the width it found for the oval table. */
  wrapRef: RefObject<HTMLDivElement | null>;
  width: number | null;
};

export const DealTable = ({ game, deal, reveal, onAnswer, wrapRef, width }: DealTableProps) => {
  const t = useTranslations("learn");
  const locale = useLocale() as "ru" | "en";
  const cards = dealCards(game, deal, reveal);
  const name = (i: number) => deal.players[i].name[locale];
  const answer = reveal ? undefined : onAnswer;

  if (game === "razz" || game === "stud") {
    const stud = game === "stud";
    // stud: the open cards tell the street (two down cards + 1–4 up)
    const street = stud ? t("quiz.streetN", { n: 2 + deal.players[0].cards.length }) : t("quiz.street");
    return (
      <div ref={wrapRef} className="mx-auto w-full max-w-[640px]">
        <RazzRows
          className="mt-4 mb-5 md:mt-6 md:mb-8 short:mt-2 short:mb-3"
          street={street}
          rows={deal.players.map((p, i) => ({
            name: name(i),
            cards: cards.hands[i],
            down: stud ? 2 : undefined,
            label: !reveal ? undefined : stud ? studLabel(t, deal, i) : lowLabel(p.best.cards),
            winner: reveal && deal.winners.includes(i),
          }))}
          onRow={answer && ((i) => answer(i as 0 | 1 | 2))}
        />
      </div>
    );
  }

  // after the answer each seat shows its hand per step: «флеш», hi-lo «флеш · лоу 7-5-3-2-A» / «две пары · лоу нет»;
  // a seat that won any step is lit
  const seats: Seat[] = deal.players.map((p, i) => ({
    pos: p.seat as Seat["pos"],
    name: name(i),
    stack: reveal ? deal.steps.map((_, k) => stepHandLine(t, deal, k, i, locale)).join(" · ") : t("quiz.allIn"),
    marker: p.marker ?? undefined,
    state: reveal && deal.steps.some((st) => st.winners.includes(i)) ? "winner" : "normal",
    cards: cards.hands[i],
  }));
  return (
    <>
      {game === "short-deck" && (
        <p className="mx-auto mt-3 w-fit max-w-full rounded-full border border-brand/40 bg-brand/10 px-3.5 py-1 text-center text-xs-plus font-semibold text-ink md:mt-4 md:text-13 short:mt-2">
          {t("quiz.games.short-deck.note")}
        </p>
      )}
      {/* the table shrinks with the window height so the bar never covers a seat (useTableFit) */}
      <div ref={wrapRef} className="mx-auto max-w-full" style={{ width: width ?? undefined }}>
        <PokerTable
          wide
          fan={game === "omaha" || game === "omaha-hi-lo"}
          compact={width !== null && width < COMPACT_BELOW}
          className={TABLE_MARGINS}
          street={t("quiz.street")}
          board={cards.board}
          seats={seats}
          onSeat={answer && ((pos) => answer(deal.players.findIndex((p) => p.seat === pos) as 0 | 1 | 2))}
        />
      </div>
    </>
  );
};
