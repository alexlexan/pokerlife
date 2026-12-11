// Frame CamuazCi_V (desktop) / 98I6RQywYA (mobile). Keep the structure identical to ru/2-7-ofc.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "2-7-ofc",
  title: "2-7 OFC",
  h1: "2-7 OFC: Chinese poker with lowball in the middle",
  subtitle: "Deuce Pineapple · Open-Face Chinese Poker with 2-7 in the Middle",
  level: "advanced",
  minutes: 12,
  prereq: "You need to know OFC and 2-7 lowball",
  updated: "2026-12-11",
  lead: "2-7 OFC is \"Pineapple\" (Pineapple OFC is a variant of open-face Chinese poker where, after the first five cards, you take three each time and discard one) in which the middle row is played the other way round: the lowest hand wins there under 2-7 lowball rules. The top and bottom rows stay ordinary. Because of this everything changes: where to put the cards, what counts as a dead hand and how to reach Fantasyland.",
  sections: [
    {
      id: "quick",
      title: "In a nutshell",
      blocks: [
        {
          t: "grid",
          items: [
            {
              title: "Cards in the layout",
              text: "3 on top, 5 each in the middle and at the bottom. Two or three players can play.",
              value: "13",
            },
            {
              title: "The middle row is low",
              text: "Five different cards, none higher than a ten, with no pair, straight or flush.",
              value: "2-7",
            },
            {
              title: "Top no stronger than bottom",
              text: "The top row can't be stronger than the bottom row.",
              value: "↓",
            },
            {
              title: "Fantasyland",
              text: "A pair of kings or better on top, or 7-5-4-3-2 in the middle.",
              value: "KK",
            },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is 2-7 OFC",
      blocks: [
        {
          t: "p",
          text: "In [open-face Chinese poker](/learn/ofc) (OFC) each player sets 13 cards into three poker hands face up, and then the rows are compared with the opponents' and points are counted. There are no betting rounds and no bluffing: the players agree in advance how much a point is worth.",
        },
        {
          t: "p",
          text: "2-7 OFC, or **Deuce Pineapple**, works like regular Pineapple — with the same dealing order and discard — but the middle row is built under [2-7 lowball](/learn/2-7-triple-draw) rules. There you need the weakest hand: five small different cards that make nothing. The ace in this row is a high card, and a straight and a flush spoil the hand.",
        },
      ],
    },
    {
      id: "rows",
      title: "Three rows",
      blocks: [
        {
          t: "table",
          head: ["Row", "Cards", "Which hand you need"],
          rows: [
            [
              "Top",
              "3",
              "Ordinary, \"for high\": high card, a pair or three of a kind. A three-card hand can't make a straight or a flush.",
            ],
            [
              "Middle",
              "5",
              "2-7 lowball: the lower, the better. You need a hand of ten or lower, with no pair, straight or flush.",
            ],
            [
              "Bottom",
              "5",
              "An ordinary five-card hand: from high card to a royal flush.",
            ],
          ],
        },
        {
          t: "p",
          text: "The order of the rows is checked only between the top and the bottom: the top can't be stronger than the bottom. The middle row lives by its own rules, so a pair of aces on top above a low middle is a perfectly normal layout.",
        },
      ],
    },
    {
      id: "flow",
      title: "How the hand is played",
      blocks: [
        {
          t: "p",
          text: "Played two-handed (heads-up) or three-handed. The button — the dealer marker — moves around the table; the player to its left acts first.",
        },
      ],
    },
    {
      id: "round1",
      title: "The first five cards",
      badge: "Round 1",
      blocks: [
        {
          t: "p",
          text: "Each player gets five cards and sets all five face up in any rows. A card once placed can't be moved.",
        },
      ],
    },
    {
      id: "round25",
      title: "Three cards — two into the rows, one discarded",
      badge: "Rounds 2–5",
      blocks: [
        {
          t: "p",
          text: "After that each player gets three cards: two go into any rows, the third is discarded **face down**. The discard is out of the game, isn't shuffled back into the deck, and the opponents don't see it. In total 5 + 4 × 2 = **13 cards** in the layout and 4 in the discard — 17 cards per player, so a fourth player would not have enough deck.",
        },
        {
          t: "cards",
          cards: ["Ks", "Ah", "Jh", "4d", "2c"],
          size: "sm",
          caption:
            "**Round 1 · five dealt** — Anna puts the king of spades on top, and the ace and jack of hearts at the bottom, building toward a flush. The 4♦ and 2♣ go in the middle, the start of a low hand.",
        },
        {
          t: "cards",
          cards: ["Kd", "3s", { c: "Qc", state: "dim" }],
          size: "sm",
          caption:
            "**Round 2 · three dealt** — The K♦ goes on top: already a pair of kings and the way into Fantasyland. The 3♠ goes in the middle. The Q♣ is discarded.",
        },
        {
          t: "p",
          text: "This is how Anna's hand from the scoring example below begins.",
        },
      ],
    },
    {
      id: "final",
      title: "Showdown and scoring",
      badge: "Finish",
      blocks: [
        {
          t: "p",
          text: "When everyone has 13 cards, the rows are compared pair by pair: top with top, middle with middle, bottom with bottom. In the middle row the lower hand wins.",
        },
      ],
    },
    {
      id: "dead",
      title: "Dead hand",
      blocks: [
        {
          t: "p",
          text: "A hand is valid (live) if two conditions are met: **the top row isn't stronger than the bottom row** as ordinary poker hands, and **the middle row is a ten or lower**, that is, its highest card is no higher than a ten, and it has no pair, straight or flush. If at least one is broken, the hand is **dead** (a \"foul\") and automatically loses all three rows.",
        },
        {
          t: "h3",
          text: "Vika · dead hand",
        },
        {
          t: "p",
          text: "The middle row paired up",
        },
        {
          t: "cards",
          cards: ["Qh", "Qc", "7d"],
          size: "sm",
          caption: "Top · a pair of queens",
        },
        {
          t: "cards",
          cards: [
            "9s",
            { c: "8d", state: "dim" },
            { c: "8h", state: "dim" },
            "5c",
            "2s",
          ],
          size: "sm",
          caption: "Middle · a pair of eights — not a low hand",
        },
        {
          t: "cards",
          cards: ["8c", "7c", "6s", "5d", "4c"],
          size: "sm",
          caption: "Bottom · a straight",
        },
        {
          t: "h3",
          text: "What happened",
        },
        {
          t: "p",
          text: "The top and bottom are fine, the middle is broken",
        },
        {
          t: "p",
          text: "A pair of queens on top is weaker than a straight at the bottom — that rule is kept. But in the last round a second eight had to go into the middle: a pair in lowball is a dead hand.",
        },
        {
          t: "p",
          text: "Result: Vika loses all three rows, the opponent with a live hand gets +3 for the rows and +3 for the scoop, plus his bonuses. Vika's own bonuses — 7 points for a pair of queens and 2 for a straight — are forfeited.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "The middle row breaks from a single card.",
          text: "In regular OFC a weak middle simply loses, but here any pair, straight, flush or jack in the middle row kills the whole hand. Don't put a card of a rank that is already there into the middle.",
        },
      ],
    },
    {
      id: "scoring",
      title: "Scoring",
      blocks: [
        {
          t: "p",
          text: "Points are counted between every pair of players separately. In a three-handed game each player compares his hand with two opponents.",
        },
        {
          t: "table",
          head: ["For what", "Points", "How it works"],
          rows: [
            [
              "A row won",
              "+1",
              "Top and bottom — the stronger hand, middle — the lower hand. With a tie there are no points.",
            ],
            [
              "A scoop",
              "+3",
              "You won all three rows — another 3 points on top.",
            ],
            [
              "Royalties",
              "per the table",
              "For a strong hand in a row. Paid even for a lost row, if the hand is live.",
            ],
            [
              "Dead hand",
              "all rows lost",
              "The opponent gets 3 + 3 and his royalties, your own royalties don't count.",
            ],
          ],
        },
      ],
    },
    {
      id: "royalties",
      title: "Royalties",
      blocks: [
        {
          t: "p",
          text: "The bottom and top rows pay as in regular Pineapple. The middle row got its own scale: the bonus starts from a nine, and the best hand 7-5-4-3-2 — \"the number one\" (called the wheel in English 2-7 OFC tables) — is worth 8 points.",
        },
        {
          t: "table",
          head: ["Bottom row", "Points"],
          rows: [
            ["Straight", "+2"],
            ["Flush", "+4"],
            ["Full house", "+6"],
            ["Four of a kind", "+10"],
            ["Straight flush", "+15"],
            ["Royal flush", "+25"],
          ],
        },
        {
          t: "table",
          head: ["Middle row, 2-7", "Points"],
          rows: [
            ["Jack-high and up, a pair, a straight, a flush", "dead"],
            ["Ten", "0"],
            ["Nine", "+1"],
            ["Eight", "+2"],
            ["Seven", "+4"],
            ["7-5-4-3-2", "+8"],
          ],
        },
        {
          t: "p",
          text: "In the top row the bonus is paid for pairs from sixes up and for any three of a kind:",
        },
        {
          t: "table",
          head: ["Pair on top", "Points"],
          rows: [
            ["6-6", "+1"],
            ["7-7", "+2"],
            ["8-8", "+3"],
            ["9-9", "+4"],
            ["10-10", "+5"],
            ["J-J", "+6"],
            ["Q-Q", "+7"],
            ["K-K", "+8"],
            ["A-A", "+9"],
          ],
        },
        {
          t: "table",
          head: ["Three of a kind on top", "Points"],
          rows: [
            ["2", "+10"],
            ["3", "+11"],
            ["4", "+12"],
            ["5", "+13"],
            ["6", "+14"],
            ["7", "+15"],
            ["8", "+16"],
            ["9", "+17"],
            ["10", "+18"],
            ["J", "+19"],
            ["Q", "+20"],
            ["K", "+21"],
            ["A", "+22"],
          ],
        },
        {
          t: "p",
          text: "\"Seven\" in the table means any hand with a seven on top except 7-5-4-3-2: for example, 7-6-4-3-2. The result between two players is the points for the rows plus the difference of their royalties.",
        },
      ],
    },
    {
      id: "example",
      title: "Scoring example",
      blocks: [
        {
          t: "p",
          text: "Anna and Boris play heads-up and have finished the hand. Both hands are live: the top is no stronger than the bottom, and the middle rows are no higher than a ten.",
        },
        {
          t: "h3",
          text: "Anna",
        },
        {
          t: "p",
          text: "Royalties: 8 + 2 + 4 = 14",
        },
        {
          t: "cards",
          cards: [{ c: "Ks", state: "win" }, { c: "Kd", state: "win" }, "5c"],
          size: "sm",
          caption: "Top · a pair of kings +8",
        },
        {
          t: "cards",
          cards: [
            { c: "8s", state: "win" },
            { c: "6h", state: "win" },
            { c: "4d", state: "win" },
            { c: "3s", state: "win" },
            { c: "2c", state: "win" },
          ],
          size: "sm",
          caption: "Middle · eight-low 8-6-4-3-2 +2",
        },
        {
          t: "cards",
          cards: ["Ah", "Jh", "9h", "7h", "3h"],
          size: "sm",
          caption: "Bottom · flush +4",
        },
        {
          t: "h3",
          text: "Boris",
        },
        {
          t: "p",
          text: "Royalties: 1 + 6 = 7",
        },
        {
          t: "cards",
          cards: ["Ac", "9s", "4h"],
          size: "sm",
          caption: "Top · ace high",
        },
        {
          t: "cards",
          cards: ["9d", "7c", "5s", "4s", "2d"],
          size: "sm",
          caption: "Middle · nine-low 9-7-5-4-2 +1",
        },
        {
          t: "cards",
          cards: [
            { c: "6s", state: "win" },
            { c: "6c", state: "win" },
            { c: "6d", state: "win" },
            { c: "Ts", state: "win" },
            { c: "Tc", state: "win" },
          ],
          size: "sm",
          caption: "Bottom · full house +6",
        },
        {
          t: "table",
          head: ["Step", "Anna", "Boris", "Result"],
          rows: [
            ["Top row", "A pair of kings", "Ace high", "Anna +1"],
            [
              "Middle row",
              "8-6-4-3-2",
              "9-7-5-4-2",
              "Anna +1 — an eight is lower than a nine",
            ],
            ["Bottom row", "Flush", "Full house", "Boris +1"],
            ["Rows", "2", "1", "Anna +1, no scoop"],
            ["Royalties", "14", "7", "Anna +7"],
            ["Total", "+8", "−8", "Boris pays Anna 8 points"],
          ],
        },
        {
          t: "p",
          text: "Boris won the bottom row, yet still lost the hand: Anna's bonuses for the kings and the flush outweighed it. And the pair of kings on top also sends Anna into Fantasyland.",
        },
      ],
    },
    {
      id: "fantasy",
      title: "Fantasyland and super Fantasyland",
      blocks: [
        {
          t: "p",
          text: "**Fantasyland** is a special next hand. In 2-7 OFC you get into it in two ways: by making **a pair of kings or better on top** in a live hand, or **7-5-4-3-2 in the middle**. In Fantasyland you get **14 cards** at once, set 13 of them face down and discard one. The opponents finish their hands in the usual order, and then their rows are compared with yours.",
        },
        {
          t: "p",
          text: "**To stay in Fantasyland** for another hand, one of three things must be in your Fantasyland hand: three of a kind on top, 7-5-4-3-2 in the middle, or four of a kind or better at the bottom.",
        },
        {
          t: "p",
          text: "**Super Fantasyland** is a find of 2-7 OFC in particular. If in an ordinary hand you meet both entry conditions at once — a strong top and 7-5-4-3-2 in the middle — the next hand is dealt with **15 cards**. If you stay in Fantasyland — whether from an ordinary hand or from super Fantasyland — the next hand is still an ordinary Fantasyland hand, with 14 cards.",
        },
        {
          t: "h3",
          text: "Double entry",
        },
        {
          t: "p",
          text: "Royalties: 9 + 8 + 6 = 23 · super Fantasyland",
        },
        {
          t: "cards",
          cards: [{ c: "As", state: "win" }, { c: "Ad", state: "win" }, "3c"],
          size: "sm",
          caption: "Top · a pair of aces +9",
        },
        {
          t: "cards",
          cards: [
            { c: "7c", state: "win" },
            { c: "5d", state: "win" },
            { c: "4s", state: "win" },
            { c: "3h", state: "win" },
            { c: "2d", state: "win" },
          ],
          size: "sm",
          caption: "Middle · 7-5-4-3-2 +8",
        },
        {
          t: "cards",
          cards: ["Ks", "Kh", "Kc", "9c", "9d"],
          size: "sm",
          caption: "Bottom · full house +6",
        },
        {
          t: "h3",
          text: "How to read this layout",
        },
        {
          t: "p",
          text: "Both entry conditions in one hand",
        },
        {
          t: "p",
          text: "A pair of aces on top is the first ticket into Fantasyland, 7-5-4-3-2 in the middle is the second. Together they give super Fantasyland: 15 cards instead of 14.",
        },
        {
          t: "p",
          text: "The hand is live: a pair of aces is weaker than the full house at the bottom, and the middle has no pair and the suits are different. If all five middle cards were of one suit, the flush would make the hand dead.",
        },
        {
          t: "p",
          text: "Such a double bonus is rare, but it is worth keeping in mind from the very first rounds.",
        },
      ],
    },
    {
      id: "strategy",
      title: "Strategy",
      blocks: [
        {
          t: "p",
          text: "**Split the deck in half.** The cards from the deuce to the eight are needed for the middle, the face cards and aces for the top and bottom. Put pairs and flush draws at the bottom, high single cards at the bottom or on top.",
        },
        {
          t: "p",
          text: "**Build the middle carefully.** Every card there must be of a new rank. It is better to put a nine and a ten in the middle at the very end, when there is nowhere else: the ten gives no bonus, and a jack already kills the hand.",
        },
        {
          t: "p",
          text: "**Count outs for the middle.** Outs are the cards that complete the hand you need. All the cards on the table are face up: if an opponent has already put three sevens down, counting on a seven for the middle is almost pointless. Remember your own discard too.",
        },
        {
          t: "p",
          text: "**The top isn't dangerous for the middle.** In regular Pineapple a pair of kings on top demands an even stronger middle. Here it is enough for the bottom to be stronger than the top — so chasing kings and aces on top is easier: only the bottom row has to back them up.",
        },
        {
          t: "p",
          text: "**\"The number one\" isn't a goal from the first round.** 7-5-4-3-2 gives 8 points and Fantasyland, but you can't build it at the cost of a dead hand. If the middle is already a seven or an eight, take a safe bonus.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "The main rule.",
          text: "First a live hand, then bonuses. A dead hand gives the opponent 6 points plus his royalties and burns yours.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "How does 2-7 OFC differ from regular Pineapple?",
      a: "Only in the middle row: it is played as 2-7 lowball, has its own bonus scale, and the entry into Fantasyland is a pair of kings on top or 7-5-4-3-2 in the middle. The deal and the discard are the same.",
    },
    {
      q: "Does the middle row have to be stronger than the top one?",
      a: "No. The only check is that the top is no stronger than the bottom. The middle must be a ten or lower with no pair, straight or flush.",
    },
    {
      q: "Is the ace in the middle a low card?",
      a: "No. In 2-7 lowball the ace is always high, so an ace in the middle row makes the hand dead, just like a jack, a queen or a king.",
    },
    {
      q: "How many players can play?",
      a: "Two or three. Each uses 17 cards, and the discard doesn't return to the deck — a fourth player wouldn't have enough.",
    },
    {
      q: "What if the middle rows are equal?",
      a: "For example, both have 8-6-4-3-2. Suits aren't compared, the row is a tie, and nobody gets a point for it.",
    },
    {
      q: "Are bonuses paid for a lost row?",
      a: "Yes, if the hand is live. A flush at the bottom brings 4 points even if the opponent has a full house there.",
    },
    {
      q: "Why \"Deuce Pineapple\"?",
      a: "Deuce is the two, from the \"deuce-to-seven\" lowball in the middle. Pineapple is the OFC variant where you take three cards and discard one.",
    },
  ],
  related: [],
  tile: {
    text: "Pineapple where the middle row is played as 2-7 lowball: the lower, the better.",
    tone: "green",
    cards: ["7c", "5d", "2d"],
    abbr: "2-7",
  },
  seo: {
    title: "2-7 OFC: Chinese poker with lowball rules",
    description:
      "2-7 OFC (Deuce Pineapple) rules: the three rows, how a hand is played, the dead hand, scoring, royalty bonuses, Fantasyland and super Fantasyland, strategy.",
  },
} satisfies LearnPage;

export default page;
