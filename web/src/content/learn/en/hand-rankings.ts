// Frame gjdEIEa7nM (desktop) / pPOi4RV_Fl (mobile). Keep the structure identical to ru/hand-rankings.ts.
import type { LearnPage } from "../types";

const ODDS = "of hands by the river (7 cards)";

const page = {
  slug: "hand-rankings",
  title: "Hand rankings",
  h1: "Poker hand rankings: from strongest to weakest",
  level: "beginner",
  minutes: 8,
  updated: "2026-12-11",
  lead: "A poker hand is five cards (four only in Badugi). Below are all ten hands in order of strength, each with an example and how often it comes up in Hold'em by the [river](/learn/glossary/river). Learn the order and you've got half the rules down.",
  sections: [
    {
      id: "all",
      title: "All hands",
      blocks: [
        {
          t: "handRanks",
          rows: [
            {
              name: "Royal flush",
              cards: ["As", "Ks", "Qs", "Js", "Ts"],
              text: "Ace, king, queen, jack and ten of the same suit. The strongest hand in poker: nothing beats it.",
              odds: `≈ 0.003% ${ODDS}`,
            },
            {
              name: "Straight flush",
              cards: ["9h", "8h", "7h", "6h", "5h"],
              text: "Five cards in a row of one suit. Of two straight flushes, the one with the higher top card wins.",
              odds: `≈ 0.03% ${ODDS}`,
            },
            {
              name: "Four of a kind",
              cards: ["Qc", "Qh", "Qd", "Qs", "4d"],
              text: "Four cards of one rank and any fifth card. Four queens beat four jacks.",
              odds: `≈ 0.17% ${ODDS}`,
            },
            {
              name: "Full house",
              cards: ["Th", "Tc", "Td", "7s", "7h"],
              text: "Three of a kind plus a pair. The trips are compared first, then the pairs: \"tens full of sevens\" beats \"nines full of aces\".",
              odds: `≈ 2.6% ${ODDS}`,
            },
            {
              name: "Flush",
              cards: ["Ad", "Jd", "8d", "6d", "2d"],
              text: "Five cards of one suit, not in a row. Compared by the highest card, then the next one if those are equal.",
              odds: `≈ 3% ${ODDS}`,
            },
            {
              name: "Straight",
              cards: ["9c", "8h", "7s", "6d", "5c"],
              text: "Five cards in a row, mixed suits. The ace can be high (10-J-Q-K-A) or low (A-2-3-4-5), but never in the middle.",
              odds: `≈ 4.6% ${ODDS}`,
            },
            {
              name: "Three of a kind (set, trips)",
              cards: ["8s", "8h", "8c", "Kd", "3s"],
              text: "Three cards of one rank. A [set](/learn/glossary/set) is a pocket pair plus a third card on the board; [trips](/learn/glossary/trips) is a pair on the board plus one in your hand.",
              odds: `≈ 4.8% ${ODDS}`,
            },
            {
              name: "Two pair",
              cards: ["Jh", "Jc", "5s", "5d", "Ac"],
              text: "Two different pairs and a fifth card. The higher pair is compared first, then the lower pair, then the fifth card.",
              odds: `≈ 23% ${ODDS}`,
            },
            {
              name: "One pair",
              cards: ["Ah", "As", "Qc", "9d", "4h"],
              text: "Two cards of one rank. The most common hand, and this is where [kickers](/learn/glossary/kicker) decide everything.",
              odds: `≈ 44% ${ODDS}`,
            },
            {
              name: "High card",
              cards: ["Ac", "Jd", "8h", "6s", "3c"],
              text: "No made hand: the highest card is compared, then the next one, and so on down to the fifth.",
              odds: `≈ 17% ${ODDS}`,
            },
          ],
        },
      ],
    },
    {
      id: "compare",
      title: "How hands are compared",
      blocks: [
        {
          t: "p",
          text: "First the **hand type** is compared: any [flush](/learn/glossary/flush) beats any [straight](/learn/glossary/straight), any pair beats any [high card](/learn/glossary/high-card). If the type is the same, the cards that make it are compared, from the highest down. A suit never decides whose hand is stronger (in stud it only decides who posts the bring-in and who gets the odd chip in a split pot): a spade flush is no stronger than a diamond flush, and two identical straights split the pot.",
        },
        {
          t: "p",
          text: "The order of ranks: **A, K, Q, J, 10, 9, 8, 7, 6, 5, 4, 3, 2**. The ace is the highest card, but in the A-2-3-4-5 straight (the \"[wheel](/learn/glossary/wheel)\") it plays as a one, and that is the lowest straight.",
        },
        {
          t: "p",
          text: "Only five cards ever count. The sixth and seventh cards in Hold'em play no part in the comparison, even if they are higher.",
        },
      ],
    },
    {
      id: "kicker",
      title: "Kicker",
      blocks: [
        {
          t: "p",
          text: "The **kicker** is a card that isn't part of the hand itself but breaks the tie between otherwise equal hands. You need it most often with equal pairs: both players have a pair of aces, and the one with the higher second card wins.",
        },
        {
          t: "versus",
          sep: "vs",
          sides: [
            {
              cards: [
                { c: "Ac", state: "win" },
                { c: "Kh", state: "win" },
              ],
              title: "Pair of aces, king kicker",
              note: "Wins",
              win: true,
            },
            { cards: ["As", "Qd"], title: "Pair of aces, queen kicker", note: "Loses" },
          ],
          board: ["Ah", "9c", "6s", "4d", "2h"],
        },
      ],
    },
    {
      id: "tricky",
      title: "Tricky cases",
      blocks: [
        {
          t: "p",
          text: "**Split: both play the board.** If both players' best five cards are on the board, the pot is split, whatever they hold.",
        },
        {
          t: "versus",
          sep: "=",
          sides: [
            {
              cards: [
                { c: "Qc", state: "dim" },
                { c: "Jc", state: "dim" },
              ],
              title: "Ace-high straight (Broadway) on the board",
              note: "Splits the pot",
            },
            {
              cards: [
                { c: "7h", state: "dim" },
                { c: "2s", state: "dim" },
              ],
              title: "The same straight",
              note: "Splits the pot",
            },
          ],
          board: ["Th", "Jd", "Qs", "Kh", "Ac"],
        },
        {
          t: "p",
          text: "**A flush on the board.** If the board shows five cards of one suit, the winner is the player holding the highest card of that suit that can replace the lowest board card. If nobody has one, it is a split.",
        },
        {
          t: "p",
          text: "**Three pairs: the top two play.** If the board has two pairs and you hold a third, only the two highest pairs go into your hand, plus the best remaining card as the fifth. The lowest pair doesn't count.",
        },
        {
          t: "versus",
          sep: "vs",
          sides: [
            {
              cards: [
                { c: "9c", state: "win" },
                { c: "9h", state: "win" },
              ],
              title: "Kings and nines",
              note: "Wins",
              win: true,
            },
            { cards: ["Ad", "8c"], title: "Kings and fives, ace kicker", note: "Loses" },
          ],
          board: ["Ks", "Kd", "5h", "5c", "2s"],
        },
        {
          t: "p",
          text: "**Straight against straight.** The one with the higher top card wins: a ten-high straight (6-7-8-9-10) beats a nine-high straight (5-6-7-8-9). The A-2-3-4-5 wheel loses to any other straight.",
        },
        {
          t: "p",
          text: "**Full house against full house.** The trips decide, not the pair. If the trips are on the board, both players have a [full house](/learn/glossary/full-house) built on them, and then the higher pair wins.",
        },
      ],
    },
    {
      id: "odds",
      title: "Probabilities",
      blocks: [
        {
          t: "p",
          text: "How often each hand comes up when you see all seven cards (as in Hold'em by the river) and when you see only five (as in five-card poker). The ranking is based on how rare each hand is in five cards. With seven cards the frequencies differ: high card (17%) comes up less often than one pair or [two pair](/learn/glossary/two-pair), but it is still weaker than both.",
        },
        {
          t: "table",
          head: ["Hand", "From 7 cards", "From 5 cards"],
          rows: [
            ["Royal flush", "0.0032%", "0.00015%"],
            ["Straight flush", "0.028%", "0.0014%"],
            ["Four of a kind", "0.17%", "0.024%"],
            ["Full house", "2.6%", "0.14%"],
            ["Flush", "3.0%", "0.20%"],
            ["Straight", "4.6%", "0.39%"],
            ["Three of a kind", "4.8%", "2.1%"],
            ["Two pair", "23.5%", "4.8%"],
            ["One pair", "43.8%", "42.3%"],
            ["High card", "17.4%", "50.1%"],
          ],
        },
      ],
    },
    {
      id: "other-games",
      title: "In other games",
      blocks: [
        {
          t: "p",
          text: "**Omaha.** The hands are the same, but you must use exactly two cards from your hand and exactly three from the board. Four hearts in your hand and one on the board isn't a flush.",
        },
        {
          t: "p",
          text: "**Short Deck.** The twos through fives are removed from the deck, so a flush is harder to make than a full house, so it ranks higher. The lowest straight is A-6-7-8-9. In most games a straight beats three of a kind, as in regular Hold'em; some put three of a kind higher, so check the table rules.",
        },
        {
          t: "p",
          text: "**Lowball: Razz, 2-7, Badugi.** In [lowball](/learn/glossary/lowball) games the pot goes to the weakest (lowest) hand. In Razz the best hand is A-2-3-4-5, in 2-7 it is 7-5-4-3-2 in mixed suits; straights and flushes count against you in 2-7. That same 7-5-4-3-2 is the worst possible hand in regular poker. In Badugi a hand is four cards: you need four different suits and four different ranks, and the best is A-2-3-4.",
        },
      ],
    },
    {
      id: "quiz",
      title: "Test yourself",
      blocks: [{ t: "quizBanner", text: "10 tricky hands: kickers, split pots, a flush on the board." }],
    },
  ],
  faq: [
    { q: "What is the strongest hand?", a: "A [royal flush](/learn/glossary/royal-flush): A-K-Q-J-10 of one suit. A [straight flush](/learn/glossary/straight-flush) and [four of a kind](/learn/glossary/quads) come next." },
    {
      q: "Which is stronger, a flush or a straight?",
      a: "A flush. Five cards of one suit are harder to make than five in a row. That holds in every high-hand game, and in Short Deck a flush beats a full house as well.",
    },
    {
      q: "Does a full house beat a flush?",
      a: "Yes. The order is four of a kind, full house, flush, straight. In Short Deck the flush and the full house swap places.",
    },
    {
      q: "Can two players have the same hand?",
      a: "Yes. If the best five cards match by rank, the pot is split evenly: suits don't count.",
    },
    {
      q: "Is the ace high or low?",
      a: "High, but in the A-2-3-4-5 straight it plays as a one. A wraparound straight like Q-K-A-2-3 doesn't count.",
    },
    {
      q: "How many cards make a hand?",
      a: "Five (four in Badugi). If you have four of a kind, the fifth card is the kicker; the sixth and seventh never count.",
    },
    {
      q: "What are \"the nuts\"?",
      a: "The best possible hand on a given board. On a {Ks} {9h} {4h} {2c} {7h} board [the nuts](/learn/glossary/nuts) is the ace-high heart flush.",
    },
  ],
  related: ["texas-holdem", "omaha", "short-deck", "razz"],
  tile: {
    text: "Ten hands from a royal flush down to high card. Nothing else makes sense without them.",
    tone: "green",
    cards: ["As", "Ks", "Qs", "Js", "Ts"],
  },
  seo: {
    title: "Poker hand rankings: what beats what",
    description:
      "All 10 poker hands in order from royal flush to high card, with cards, odds and the tricky cases: kickers, split pots and a flush on the board.",
  },
} satisfies LearnPage;

export default page;
