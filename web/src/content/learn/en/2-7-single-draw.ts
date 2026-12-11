// Frame cqQbafyLOJ (desktop) / U3Ji8NK9dG (mobile). Keep the structure identical to ru/2-7-single-draw.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "2-7-single-draw",
  title: "2-7 Single Draw",
  h1: "2-7 Single Draw: one draw and your whole stack on the line",
  subtitle: "No-Limit 2-7 Single Draw · Kansas City Lowball",
  level: "intermediate",
  minutes: 12,
  prereq: "You need to know the poker hand rankings",
  updated: "2026-12-11",
  lead: "Single draw is the oldest 2-7 event at the [WSOP](/learn/glossary/wsop): it has been played since 1973. Five cards face down, one draw, two betting rounds and no-limit betting: you can move all-in at any time. The lowest hand wins, and the best possible one is 7-5-4-3-2.",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            {
              title: "Draw",
              text: "You draw once, discarding anywhere from zero to five cards.",
              value: "1",
            },
            {
              title: "Betting rounds",
              text: "Before the draw and after it, then the [showdown](/learn/glossary/showdown).",
              value: "2",
            },
            {
              title: "No-limit",
              text: "A bet is anything from the big [blind](/learn/glossary/blinds) up to your whole stack.",
              value: "NL",
            },
            {
              title: "Best hand",
              text: "7-5-4-3-2 of mixed suits, known as a **number one**. The ace is always high.",
              value: "7-5",
            },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is 2-7 Single Draw?",
      blocks: [
        {
          t: "p",
          text: "This is **2-7 lowball**: poker in reverse. The hands are the same as in hold'em, but the pot goes to the weakest hand. Pairs, [straights](/learn/glossary/straight) and [flushes](/learn/glossary/flush) count against you, and the ideal is five different small cards that make nothing. The ace counts only as a [high card](/learn/glossary/high-card).",
        },
        {
          t: "p",
          text: "It differs from [2-7 triple draw](/learn/2-7-triple-draw) in two ways: there is only one draw, and the betting is **no-limit**. It is also known as **Kansas City lowball**, and tournament schedules list it as No-Limit 2-7 Lowball Draw. Both games use the same hand rankings.",
        },
        {
          t: "p",
          text: "The table usually seats six or seven players: the WSOP championship is played at seven-handed tables. At a full table the deck may run short: six players are dealt 30 cards, 22 stay in the deck, and if five of them want to draw five cards each, 25 are needed. Then the dealer shuffles the discards and deals from them, but a player never gets back the cards they just discarded.",
        },
      ],
    },
    {
      id: "blinds",
      title: "Blinds, antes and the deal",
      blocks: [
        {
          t: "p",
          text: "The table mechanics are as in hold'em: the [button](/learn/glossary/button) (the dealer marker), and to its left the **small** and **big blind**, forced blind bets. In tournaments an [ante](/learn/glossary/ante) is added at every level: at the 2025 WSOP championship, for example, with blinds of 40,000/80,000 the ante was 120,000.",
        },
        {
          t: "p",
          text: "The dealer deals one card at a time around the table until everyone has five, all face down. The player to the left of the big blind acts first.",
        },
        {
          t: "pokerTable",
          street: "Before the draw · blinds 100/200, ante 300",
          pot: "4,000",
          board: [],
          seats: [
            {
              pos: 1,
              name: "You",
              stack: "8,200",
              marker: "D",
              state: "active",
              cards: ["7s", "5d", "3c", "2h", "Kd"],
            },
            {
              pos: 2,
              name: "Dasha",
              stack: "9,900",
              marker: "SB",
              state: "folded",
              cards: [],
            },
            {
              pos: 3,
              name: "Boris",
              stack: "7,900",
              marker: "BB",
              cards: ["xx", "xx", "xx", "xx", "xx"],
            },
            {
              pos: 4,
              name: "Anna",
              stack: "10,000",
              state: "folded",
              cards: [],
            },
            {
              pos: 5,
              name: "Vika",
              stack: "10,000",
              state: "folded",
              cards: [],
            },
            {
              pos: 6,
              name: "Gleb",
              stack: "10,000",
              state: "folded",
              cards: [],
            },
          ],
          caption:
            "The hand from the walkthrough below. The big blind posted the 300 ante for the whole table. You raised to 600 on the button, Boris on the big blind re-raised to 1,800, you called. The pot is 4,000, and the draw is ahead.",
        },
      ],
    },
    {
      id: "draw",
      title: "The draw and the betting rounds",
      blocks: [
        {
          t: "p",
          text: "The whole hand is two betting rounds with one draw in between. It is hard to get the order wrong: everything comes down to three steps.",
        },
      ],
    },
    {
      id: "round1",
      title: "Before the draw",
      badge: "Round 1",
      blocks: [
        {
          t: "p",
          text: "Betting on the five cards you were dealt. The player to the left of the big blind acts first, the blinds act last. You can fold, call or raise, for any amount up to your stack.",
        },
      ],
    },
    {
      id: "exchange",
      title: "The one draw",
      badge: "Draw",
      blocks: [
        {
          t: "p",
          text: "Each player still in the hand announces in turn how many cards they're drawing (zero to five), discards them face down and gets the same number of new ones. The first active player to the left of the button starts, and the button draws last and sees how many each opponent took. Drawing no cards is called **standing pat**.",
        },
        {
          t: "cards",
          cards: ["7s", "5d", "3c", "2h", { c: "Kd", state: "dim" }],
          size: "sm",
          caption:
            "Four cards to a seven. The king is the odd card out, so you throw it.",
        },
        {
          t: "cards",
          cards: [{ c: "8d", state: "win" }, "7s", "5d", "3c", "2h"],
          size: "sm",
          caption: "You catch the 8♦: a made 8-7-5-3-2, an eight-seven.",
        },
        {
          t: "p",
          text: "You took one card. The new one is highlighted, the dimmed one is the discard.",
        },
      ],
    },
    {
      id: "round2",
      title: "After the draw and the showdown",
      badge: "Round 2",
      blocks: [
        {
          t: "p",
          text: "The second and last betting round. The first remaining player to the left of the button acts first. If everyone else folds to a bet, the bettor takes the pot without showing. Otherwise there is a showdown and the lowest hand takes the pot. Suits aren't compared: with equal ranks the pot is split.",
        },
      ],
    },
    {
      id: "nolimit",
      title: "No-limit betting",
      blocks: [
        {
          t: "p",
          text: "Betting in single draw is as in no-limit hold'em. The minimum bet is the big blind, a raise must be at least the size of the previous bet or raise, and the maximum is all your chips, an [all-in](/learn/glossary/all-in). There are only two rounds, so stacks often go in before the draw.",
        },
        {
          t: "table",
          head: ["", "2-7 Single Draw", "2-7 Triple Draw"],
          rows: [
            ["Draws", "1", "3"],
            ["Betting rounds", "2", "4"],
            [
              "Betting",
              "No-limit: up to the whole stack",
              "Fixed: small and big bet",
            ],
            ["Players at the table", "6–7", "Usually 6, max 7"],
            [
              "Hand rankings",
              "The same: 7-5-4-3-2 is the best, straights and flushes count, the ace is high",
              "—",
            ],
          ],
        },
      ],
    },
    {
      id: "ranking",
      title: "Which hand is better",
      blocks: [
        {
          t: "p",
          text: "First you look at the **category** of the hand, and it is upside down compared to the [hand rankings](/learn/hand-rankings) of hold'em. Any hand without a pair is better than any pair, a pair is better than [two pair](/learn/glossary/two-pair), and so on. A straight and a flush stand at the very bottom.",
        },
        {
          t: "table",
          head: ["Rank", "Category", "Example"],
          rows: [
            [
              "1 (best)",
              "No pair, no straight or flush",
              "7-5-4-3-2 of mixed suits",
            ],
            ["2", "One pair", "2-2-5-6-8"],
            ["3", "Two pair", "3-3-2-2-7"],
            ["4", "Three of a kind", "2-2-2-4-5"],
            ["5", "Straight", "2-3-4-5-6, even the smallest one"],
            ["6", "Flush", "Five cards of the same suit"],
            [
              "7–9",
              "[Full house](/learn/glossary/full-house), four of a kind, [straight flush](/learn/glossary/straight-flush)",
              "The worst hands in the game",
            ],
          ],
        },
        {
          t: "p",
          text: "Almost all hands are decided in the first row. The best hands in order: **7-5-4-3-2** (the number one), 7-6-4-3-2, 7-6-5-3-2, 7-6-5-4-2, then the eights, starting with 8-5-4-3-2. The hand 7-6-5-4-3 is already a straight.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "No deuce, no seven.",
          text: "A seven-low can only be made from five different cards, deuce through seven. Without the deuce what is left is 3-4-5-6-7, a straight. That is why the deuce is the most valuable card in the game.",
        },
      ],
    },
    {
      id: "compare",
      title: "How to compare hands",
      blocks: [
        {
          t: "p",
          text: "If neither hand has a pair, the **highest cards** are compared: the one whose card is lower wins. If the highest cards are equal, compare the second, then the third and so on to the last. A hand is named by its two highest cards: \"seven-five\", \"eight-six\".",
        },
        {
          t: "h3",
          text: "Example 1. The second card decides",
        },
        {
          t: "versus",
          sep: "vs",
          sides: [
            {
              cards: [
                { c: "8s", state: "win" },
                { c: "6d", state: "win" },
                { c: "4c", state: "win" },
                { c: "3h", state: "win" },
                { c: "2s", state: "win" },
              ],
              title: "You",
              note: "eight-six",
              win: true,
            },
            {
              cards: ["8d", "7c", "4s", "3d", "2c"],
              title: "Boris",
              note: "eight-seven",
            },
          ],
          board: [],
        },
        {
          t: "p",
          text: "The highest cards are equal: eights. Next, a six against a seven: the six is lower, so your hand is better.",
        },
        {
          t: "h3",
          text: "Example 2. A flush is a trap",
        },
        {
          t: "versus",
          sep: "vs",
          sides: [
            {
              cards: ["7h", "5h", "4h", "3h", "2h"],
              title: "Anna",
              note: "flush",
            },
            {
              cards: [
                { c: "Ks", state: "win" },
                { c: "Qd", state: "win" },
                { c: "Jc", state: "win" },
                { c: "9h", state: "win" },
                { c: "8s", state: "win" },
              ],
              title: "Gleb",
              note: "king-high",
              win: true,
            },
          ],
          board: [],
        },
        {
          t: "p",
          text: "Anna has the perfect ranks, but all five are hearts. A flush loses to any hand without a pair, a straight or a flush, so even K-Q-J-9-8 beats it.",
        },
        {
          t: "h3",
          text: "Example 3. The ace is a high card",
        },
        {
          t: "versus",
          sep: "vs",
          sides: [
            {
              cards: ["As", "5d", "4c", "3h", "2s"],
              title: "Vika",
              note: "ace-high",
            },
            {
              cards: [
                { c: "9d", state: "win" },
                { c: "8c", state: "win" },
                { c: "6s", state: "win" },
                { c: "4h", state: "win" },
                { c: "3d", state: "win" },
              ],
              title: "Dasha",
              note: "nine-eight",
              win: true,
            },
          ],
          board: [],
        },
        {
          t: "p",
          text: "A-5-4-3-2 here isn't a straight but an ace-high hand. The ace is higher than the nine, so Dasha wins.",
        },
      ],
    },
    {
      id: "example",
      title: "Hand walkthrough",
      blocks: [
        {
          t: "p",
          text: "Six players, everyone has 10,000. Blinds 100/200, the 300 ante is posted by the big blind: this is the [big blind ante](/learn/glossary/big-blind-ante), a common format in modern tournaments. You are on the button with 7♠ 5♦ 3♣ 2♥ K♦: four cards to a seven and a surplus king.",
        },
      ],
    },
    {
      id: "example-r1",
      title: "Raise and re-raise",
      badge: "Round 1",
      blocks: [
        {
          t: "p",
          text: "Anna, Vika and Gleb fold. You raise to 600: in position with a **one-card draw** (four good cards, you draw one), it's a must-raise. Dasha in the small blind folds. Boris in the big blind raises to 1,800, a **3-bet** (re-raise). You call another 1,200: a one-card draw to a seven is too strong to fold. The pot is 100 + 300 + 1,800 + 1,800 = **4,000**.",
        },
      ],
    },
    {
      id: "example-draw",
      title: "Boris stands pat, you draw one",
      badge: "Draw",
      blocks: [
        {
          t: "p",
          text: "Boris draws first and **stands pat**, representing a made hand. You discard the K♦ and get the 8♦: 8-7-5-3-2, an eight-seven. Not the best eight, but a made hand of medium strength.",
        },
      ],
    },
    {
      id: "example-r2",
      title: "Boris's bet and your decision",
      badge: "Round 2",
      blocks: [
        {
          t: "p",
          text: "Boris bets 3,000. To call you need to add 3,000 to a pot that will become 10,000, so you put in 30% of the final pot. An opponent who stands pat after a 3-bet often holds a nine or a ten, and sometimes **bluffs by standing pat**. Against such a range 8-7 wins noticeably more often than three times in ten. You call.",
        },
        {
          t: "h3",
          text: "Showdown",
        },
        {
          t: "versus",
          sep: "vs",
          sides: [
            {
              cards: [
                { c: "8d", state: "win" },
                { c: "7s", state: "win" },
                { c: "5d", state: "win" },
                { c: "3c", state: "win" },
                { c: "2h", state: "win" },
              ],
              title: "You",
              note: "eight-seven · pot 10,000",
              win: true,
            },
            {
              cards: ["9h", "6s", "5c", "4d", "2c"],
              title: "Boris",
              note: "nine-six",
            },
          ],
          board: [],
        },
        {
          t: "p",
          text: "The highest card decides everything: the eight is lower than the nine. A rough 8-7 beats a smooth 9-6: the second card matters only when the highest cards are equal.",
        },
        {
          t: "table",
          head: ["Moment", "Pot", "Your stack", "Boris's stack"],
          rows: [
            ["Blinds and antes", "600", "10,000", "9,500"],
            ["After the 3-bet and the call", "4,000", "8,200", "7,900"],
            ["3,000 bet and a call", "10,000", "5,200", "4,900"],
            ["Result", "—", "15,200", "4,900"],
          ],
        },
        {
          t: "callout",
          tone: "tip",
          title: "Why a call and not a raise.",
          text: "Boris has 4,900 left after his bet. Against your all-in he'll call with a seven or a smooth eight, and fold a nine or a ten. By raising you win no more from weak hands than by calling, and lose more against strong ones. A medium made hand like 8-7 is a hand for calling.",
        },
      ],
    },
    {
      id: "strategy",
      title: "Strategy",
      blocks: [
        {
          t: "p",
          text: "There is only one draw, so a mistake in choosing the starting hand can't be fixed later. Hence the key rules:",
        },
        {
          t: "grid",
          items: [
            {
              title: "Play",
              text: "A one-card draw to a seven, or to an eight with a deuce, as well as made sevens and eights.",
              value: "",
              cards: ["7s", "4d", "3c", "2h"],
            },
            {
              title: "Don't play",
              text: "Hands that need two cards. With only one draw, you'll rarely hit both cards you need.",
              value: "",
              cards: ["7c", "3h", "2s"],
            },
            {
              title: "Careful",
              text: "Draws like 6-5-4-3, where a deuce or a seven makes a straight.",
              value: "",
              cards: ["6d", "5c", "4s", "3h"],
            },
          ],
        },
        {
          t: "p",
          text: "**Raise strong draws.** Against a made nine or ten, a one-card draw is usually an underdog: 7-5-3-2 against a made 9-6 becomes the best hand about a quarter of the time, and about a third of the time against a made ten. But raising it is still profitable: with position you decide last, and a raise and a 3-bet often make the opponent fold right away.",
        },
        {
          t: "p",
          text: "**Don't break a hand for a small upgrade.** **Breaking** means discarding a card from a made hand and drawing to a better one. With 10-9-8-7-2 there is no point in discarding the ten: if you hit, you have a rough nine; if you miss, you may pair. Breaking is worth it when the gain in strength is large, for example 9-7-4-3-2 drawing to a seven against an opponent who also draws.",
        },
        {
          t: "p",
          text: "**Standing pat is a move too.** Standing pat says: \"I already have a hand.\" An opponent drawing one card sees that and has to decide whether an improvement will be enough.",
        },
        {
          t: "p",
          text: "**Snowing** is a bluff by standing pat: not drawing with a bad hand and betting as if you had a made one. Snowing works best when you hold the cards your opponent needs: with a pair of deuces or sevens in your hand, their chances of making a strong hand are lower. This is a trick for experienced players; for a beginner it is more important to remember that standing pat doesn't always mean having it.",
        },
        {
          t: "p",
          text: "**Position decides.** On the button you draw last and know how many cards your opponent took, and after the draw you act last. Without position, play noticeably tighter.",
        },
        {
          t: "p",
          text: "**Watch the stacks.** If you have 15–20 big blinds, a one-card draw to a seven is often shoved all-in even before the draw: there is one decision, and your opponent can't push you out with a bet afterwards. With deep stacks position and bluffing are worth more: after the draw a bet can be several times the pot, and it's hard to call with a medium hand.",
        },
      ],
    },
    {
      id: "history",
      title: "History at the WSOP",
      blocks: [
        {
          t: "p",
          text: "Single draw is one of the oldest events at the World Series of Poker. The first event was played in **1973**, and since then it has been missing from the schedule only once, in 1999. In the 1970s and 80s it was one of the most expensive events of the series, and legends won it: Doyle Brunson, Bobby Baldwin, Stu Ungar.",
        },
        {
          t: "table",
          head: ["Years", "Buy-in", "What matters"],
          rows: [
            ["1973", "$3,000", "The first event, 11 entrants"],
            ["1974–1976", "$5,000", "Doyle Brunson won in 1976"],
            [
              "1977–1985",
              "$10,000",
              "Freezeout (no re-entries)",
            ],
            [
              "1986–2008",
              "$5,000",
              "Rebuys allowed in most years; there was no event in 1999",
            ],
            [
              "2009",
              "$10,000",
              "The championship is $10,000 again, and a $2,500 event appeared alongside",
            ],
            [
              "Since 2010",
              "$10,000 and $1,500",
              "The smaller event dropped to $1,500",
            ],
          ],
        },
        {
          t: "table",
          head: ["Player", "Single draw titles", "Years"],
          rows: [
            ["Billy Baxter", "5", "1975, 1978, 1982, 1987, 1993"],
            [
              "Nick Schulman",
              "3",
              "2009, 2012, 2025, all in the $10,000 championship",
            ],
            ["Bobby Baldwin", "2", "1977, 1979"],
            ["John Bonetti", "2", "1990, 1995"],
            ["Eric Seidel", "2", "1998, 2007"],
          ],
        },
        {
          t: "p",
          text: "In 2009 the $2,500 event was won by **Phil Ivey**. In 2025 the $10,000 championship drew a record 233 entries: Nick Schulman beat Darren Elias heads-up and took his seventh bracelet and $497,356. In 2026 the title went to Japan's **Naoya Kihara**: 198 entries, $428,923 for first place.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "How does single draw differ from triple draw?",
      a: "Single draw has one draw, two betting rounds and no-limit betting. [Triple draw](/learn/2-7-triple-draw) has three draws, four rounds and fixed bets. The hand rankings are the same.",
    },
    {
      q: "How many cards can I draw?",
      a: "From zero to five. Drawing none means standing pat. You decide once; there's no second chance.",
    },
    {
      q: "Do straights and flushes really count?",
      a: "Yes. 2-3-4-5-6 is a straight, five cards of the same suit is a flush, and both hands lose to any hand without a pair, a straight or a flush. Check the suits before you bet.",
    },
    {
      q: "Is the ace a low card?",
      a: "No, in 2-7 the ace is always high. A-5-4-3-2 isn't a straight and not a good hand, but \"ace-high\", worse than any hand with a king on top.",
    },
    {
      q: "What is snowing?",
      a: "A bluff by standing pat: the player doesn't draw with a bad hand and bets as if they had a made one. It works better when the bluffer holds the cards their opponent needs: deuces or sevens.",
    },
    {
      q: "Why \"Kansas City\"?",
      a: "It's just the traditional name for no-limit single-draw 2-7 [lowball](/learn/glossary/lowball). In the WSOP schedule the event is called No-Limit 2-7 Lowball Draw.",
    },
    {
      q: "Where can I play?",
      a: "The main place is the WSOP: the $10,000 championship and the $1,500 event are both on the schedule every year. In 2026 the $1,500 event drew 626 entries and the championship 198. The rules are the same, only the stack sizes and the blind structure change.",
    },
  ],
  related: [],
  tile: {
    name: "2-7 Single Draw",
    text: "Five cards, one draw, no-limit betting: the lowest hand wins, the best one is 7-5-4-3-2.",
    tone: "violet",
    cards: ["7s", "5d", "2c"],
    abbr: "SD",
  },
  seo: {
    title: "2-7 Single Draw rules: no-limit lowball with one draw",
    description:
      "2-7 Single Draw (Kansas City Lowball) rules: one draw, two rounds of no-limit betting, which hand is better, comparing hands, a hand walkthrough, strategy and the WSOP history.",
  },
} satisfies LearnPage;

export default page;
