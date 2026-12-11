// Frame w5uYBeQAf1 (desktop) / UI0QWo-vZS (mobile). Keep the structure identical to ru/big-bet-mix.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "big-bet-mix",
  title: "Big Bet Mix",
  h1: "Big Bet Mix: a mix without a single limit game",
  subtitle: "Mixed Big Bet",
  level: "advanced",
  minutes: 12,
  updated: "2026-12-11",
  prereq: "You need to know hold'em and Omaha",
  lead: "Big Bet Mix is a mix of poker games in which none is a limit game. Hold'em, Omaha and draw games rotate, but in each you can bet either your whole [stack](/learn/glossary/stack) (no-limit) or the size of the pot ([pot-limit](/learn/glossary/nl-pl-fl)). It is a mix for those who love big pots and aren't afraid of unfamiliar rules.",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            { value: "7", title: "Games in rotation", text: "That is how the [WSOP](/learn/glossary/wsop) event is set up; elsewhere the lineup may differ." },
            { value: "NL+PL", title: "Big bets only", text: "No-limit (NL) and pot-limit (PL) only: there are no limit games." },
            { value: "↻", title: "Games in a cycle", text: "Each runs for the same number of hands; the organizer sets the length of a round." },
            { value: "$2,500", title: "WSOP event", text: "On the World Series of Poker schedule since 2017." },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is Big Bet Mix?",
      blocks: [
        {
          t: "p",
          text: "In poker, \"big bet\" games are those where the size of a bet is capped not by a fixed amount but by the stack or the pot. There are two: **no-limit** (NL), where you can bet as many chips as you like, and **pot-limit** (PL), where you can bet no more than what is in the pot. Big Bet Mix puts several such games at one table and rotates them.",
        },
        {
          t: "p",
          text: "That is what sets it apart from classic mixes. In [HORSE](/learn/horse) all five games are limit games; in [8-Game](/learn/8-game) only two are big-bet games (NLH and PLO). Here big bets are possible in every hand, so your stack can go in on a single hand in any of the games.",
        },
        {
          t: "p",
          text: "The mix grew out of high-stakes cash games: professionals wanted variety, but without the \"slow\" limit games. Later it made its way into the tournament calendar: the WSOP, Poker Masters, the Lone Star Poker Series.",
        },
      ],
    },
    {
      id: "games",
      title: "The seven games",
      blocks: [
        {
          t: "p",
          text: "There is no strict standard: each organizer puts together its own set. Below are the seven games traditionally in the WSOP event, listed in the order the event description uses.",
        },
        {
          t: "table",
          head: ["Game", "How it plays", "Example hand"],
          rows: [
            [
              "**Big O** · pot-limit",
              "Omaha hi-lo (the pot is split between the high hand and the low hand) with five cards in hand. A hand is exactly two cards from your hand and three from the board. [Rules →](/learn/big-o)",
              "{Ah} {2c} {3d} {Ks} {Qd}",
            ],
            [
              "**No-Limit Hold'em** · no-limit",
              "The best-known form of poker: two cards in hand, five on the board, and you can bet up to your whole stack. [Rules →](/learn/texas-holdem)",
              "{Ac} {Qc}",
            ],
            [
              "**No-Limit 2-7 Single Draw** · no-limit",
              "Five hidden cards and one draw. The lowest hand wins; the ace is high, and straights and [flushes](/learn/glossary/flush) count against you. [Rules →](/learn/2-7-single-draw)",
              "{7c} {5d} {4s} {3h} {2c}",
            ],
            [
              "**Pot-Limit Omaha Hi-Lo** · pot-limit",
              "Four cards in hand. The pot is split in half between the high hand and the low hand (five different cards, eight or lower). This condition is called a qualifier: if nobody has such a hand, the high hand takes the whole pot. [Rules →](/learn/omaha-hi-lo)",
              "{Ad} {2s} {4h} {Kc}",
            ],
            [
              "**No-Limit Five Card Draw** · no-limit",
              "Classic [draw poker](/learn/glossary/draw-poker) for the high hand: five hidden cards, one draw, the usual hand rankings.",
              "{Kh} {Kc} {9d} {9s} {4c}",
            ],
            [
              "**Pot-Limit Omaha** · pot-limit",
              "Four cards in hand, exactly two of them play. High hand only. [Rules →](/learn/omaha)",
              "{As} {Ks} {Qh} {Jh}",
            ],
            [
              "**Pot-Limit 2-7 Triple Draw** · pot-limit",
              "The same 2-7 low hand, but with three draws, and bets up to the size of the pot instead of a limit. [Rules →](/learn/2-7-triple-draw)",
              "{8s} {6h} {4d} {3c} {2h}",
            ],
          ],
        },
        {
          t: "callout",
          tone: "tip",
          title: "The lineup changes.",
          text: "At the 2026 WSOP, no-limit [Five Card Draw](/learn/glossary/five-card-draw) was replaced by pot-limit five-card double draw (two draws). Poker Masters' Big Bet Mix has just three games: no-limit hold'em, PLO and no-limit 2-7 single draw. You'll also see pot-limit [Badugi](/learn/badugi) (a draw game for the lowest four-card hand of different suits) and Pineapple, hold'em where you are first dealt three cards and must discard one.",
        },
      ],
    },
    {
      id: "rotation",
      title: "How the game changes",
      blocks: [
        {
          t: "p",
          text: "The games go in a cycle, each for the same number of hands. In cash games the game usually changes after each orbit of the [button](/learn/glossary/button), in tournaments by number of hands or with a new [blind](/learn/glossary/blinds) level. The organizer sets the exact order and the length of a round.",
        },
        {
          t: "steps",
          items: [
            { title: "Big O", text: "Pot-limit (PL)" },
            { title: "Hold'em", text: "No-limit (NL)" },
            { title: "2-7 Single Draw", text: "No-limit (NL)" },
            { title: "Omaha Hi-Lo", text: "Pot-limit (PL)" },
            { title: "Five Card Draw", text: "No-limit (NL)" },
            { title: "Omaha", text: "Pot-limit (PL)" },
            { title: "2-7 Triple Draw", text: "Pot-limit (PL)" },
          ],
        },
        { t: "p", text: "↻ After triple draw, it's back to Big O." },
      ],
    },
    {
      id: "nl-pl",
      title: "No-limit and pot-limit",
      blocks: [
        {
          t: "p",
          text: "In all seven games the forced bets are blinds: a small and a big blind, as in hold'em. Only the cap on a bet and who gets the pot change.",
        },
        {
          t: "table",
          head: ["Game", "Betting", "Cards in hand", "Pot"],
          rows: [
            ["Big O", "Pot-limit", "5", "Split: high and low hand"],
            ["No-Limit Hold'em", "No-limit", "2", "High hand"],
            ["2-7 Single Draw", "No-limit", "5", "Low hand (2-7)"],
            ["Omaha Hi-Lo", "Pot-limit", "4", "Split: high and low hand"],
            ["Five Card Draw", "No-limit", "5", "High hand"],
            ["Pot-Limit Omaha", "Pot-limit", "4", "High hand"],
            ["2-7 Triple Draw", "Pot-limit", "5", "Low hand (2-7)"],
          ],
        },
        { t: "p", text: "The betting rules in the two structures are almost the same: only the maximum differs." },
        {
          t: "table",
          head: ["Rule", "No-limit (NL)", "Pot-limit (PL)"],
          rows: [
            ["Minimum bet", "The big blind", "The big blind"],
            ["Minimum raise", "The size of the previous bet or raise", "The same"],
            ["Maximum", "Your whole stack at any time", "The size of the pot, counting your call"],
            ["[All-in](/learn/glossary/all-in)", "Always allowed", "Only if your stack is no more than the maximum"],
          ],
        },
        { t: "h3", text: "How to work out a pot-limit bet" },
        {
          t: "p",
          text: "If someone has bet in front of you, first mentally call the bet, then add the whole resulting pot. An example with blinds of 100/200:",
        },
        {
          t: "grid",
          items: [
            {
              title: "Preflop, you act first",
              text: "Call 200 → the pot is 100 + 200 + 200 = 500 → you raise by 500. **Maximum: raise to 700**",
            },
            { title: "Flop, the pot is 1,500, no bets", text: "A bet the size of the pot. **Maximum: bet 1,500**" },
            {
              title: "Flop, the pot is 1,500, opponent bet 500",
              text: "Call 500 → the pot is 2,500 → you raise by 2,500. **Maximum: raise to 3,000**",
            },
          ],
        },
        {
          t: "callout",
          tone: "tip",
          title: "A quick formula.",
          text: "The maximum raise = three times the opponent's bet + the pot as it was before their bet. For the [flop](/learn/glossary/flop) above: 3 × 500 + 1,500 = 3,000. And at a live table you can just say \"pot\": the dealer will tell you the amount.",
        },
      ],
    },
    {
      id: "example",
      title: "A sample hand",
      blocks: [
        {
          t: "p",
          text: "A pot-limit Omaha round, six players, blinds 100/200, everyone has 10,000. You are on the button with A♠ K♠ Q♥ 9♣. The three players before you fold, and you raise the max, to 700. The small blind folds, the big blind calls. The pot is 100 + 700 + 700 = 1,500.",
        },
        { t: "p", text: "The flop is J♠ 10♦ 4♠. The opponent in the big blind bets 500: the pot is now 2,000. It's your move." },
        {
          t: "pokerTable",
          pot: "2,000",
          board: ["Js", "Td", "4s"],
          seats: [
            { pos: 1, name: "You", stack: "9,300", marker: "D", state: "active", cards: ["As", "Ks", "Qh", "9c"] },
            { pos: 2, name: "Player 2", stack: "9,900", marker: "SB", state: "folded", cards: [] },
            { pos: 3, name: "Opponent", stack: "8,800", bet: "500", marker: "BB", cards: ["xx", "xx", "xx", "xx"] },
            { pos: 4, name: "Player 4", stack: "10,000", state: "folded", cards: [] },
            { pos: 5, name: "Player 5", stack: "10,000", state: "folded", cards: [] },
            { pos: 6, name: "Player 6", stack: "10,000", state: "folded", cards: [] },
          ],
          caption: "The opponent's bet is 500, the pot is 2,000. Pot-limit lets you raise at most to 3,000: call 500 → the pot is 2,500 → plus 2,500.",
        },
        {
          t: "callout",
          tone: "note",
          title: "What you have.",
          text: "No made hand yet, just a [high card](/learn/glossary/high-card). But the draw is huge: any of the 9 remaining spades gives you an ace-high flush (A♠ K♠ from your hand and three spades from the board), and any eight, nine, queen, king or ace of another suit makes a straight. That is **22 cards out of 45** unseen, almost half the deck.",
        },
        {
          t: "callout",
          tone: "note",
          title: "Pot-limit versus no-limit.",
          text: "In pot-limit your ceiling right now is 3,000, and to put in your whole stack you need another raise or another [street](/learn/glossary/street). In a no-limit game you could move all-in for 9,300 right away. That is why in PL games the pot grows in steps, while in NL one bet decides everything.",
        },
      ],
    },
    {
      id: "which-game",
      title: "Keeping track of the game",
      blocks: [
        {
          t: "p",
          text: "When the games change every few hands, it is easy to forget what you are playing. The quickest clue is the number of cards in your hand.",
        },
        {
          t: "grid",
          items: [
            { value: "2", title: "Hold'em", text: "Two cards means no-limit hold'em. There are no other two-card games in the mix." },
            {
              value: "4",
              title: "Omaha",
              text: "Four cards: PLO or Omaha hi-lo. Check the game marker on the table, the sign that shows which game is on: it tells you whether the pot is split.",
            },
            {
              value: "5",
              title: "Big O or draw",
              text: "Five cards: Big O, 2-7 single draw, triple draw or Five Card Draw. If a flop comes down on the table, it is Big O.",
            },
          ],
        },
        {
          t: "callout",
          tone: "tip",
          title: "The ace changes in value.",
          text: "In Big O and Omaha hi-lo the ace is good for both the high and the low hand. In 2-7 the ace is always a high card, and the worst one for a low hand. Before every hand, remind yourself what you are playing for.",
        },
      ],
    },
    {
      id: "strategy",
      title: "Strategy",
      blocks: [
        {
          t: "p",
          text: "As in any mix, the winner isn't the best player in one game but the one with fewer weak spots. Here is where to start.",
        },
        {
          t: "grid",
          items: [
            { value: "1", title: "Know all seven games", text: "One game you don't know costs more here than in a limit mix: a mistake can cost your whole stack." },
            { value: "2", title: "Watch the game marker", text: "Before every hand, check which game is on and what its betting cap is." },
            {
              value: "3",
              title: "Find an opponent's weak game",
              text: "Note who gets lost in the draw games or Big O. In those rounds, play more pots with them and try to get heads-up.",
            },
            {
              value: "4",
              title: "Avoid the strong players",
              text: "If someone clearly dominates in one or two games, don't play marginal pots against them in exactly those games.",
            },
            {
              value: "5",
              title: "Count stacks",
              text: "In no-limit a short stack can double up in one hand. In pot-limit the pot grows in steps, so plan which street your stack goes in on.",
            },
            {
              value: "6",
              title: "Hi-lo: don't be greedy",
              text: "In Big O and Omaha hi-lo, winning half of a big pot is often worth less than it looks. Hands that play for both halves are worth more.",
            },
          ],
        },
      ],
    },
    {
      id: "history",
      title: "History and the WSOP",
      blocks: [
        {
          t: "p",
          text: "At the World Series of Poker (WSOP), Big Bet Mix was first played in 2017, as a $2,500 buy-in event. Since then the field has nearly doubled, and the winner gets a bracelet, the WSOP's top trophy. A separate $10,000 event was held at Poker Masters: in 2019 it was won by France's Julien Martini.",
        },
        {
          t: "table",
          head: ["Year", "Entrants", "Winner", "Prize"],
          rows: [
            ["2017", "197", "Jens Lakemeier (Germany), the first champion", "$112,232"],
            ["2018", "205", "Scott Bohlman", "$122,138"],
            ["2019", "218", "Loren Klein", "$127,808"],
            ["2023", "376", "Julio Belluscio, an attendance record at the time", "$190,240"],
            ["2024", "468", "Wing Po Liu (Hong Kong)", "$209,942"],
            ["2025", "458", "Aaron Kupin; Daniel Negreanu finished fourth", "$206,982"],
            ["2026", "386", "Dylan Smith", "$182,591"],
          ],
        },
        { t: "p", text: "Data is from PokerNews reports. The table includes only the years whose results we checked." },
      ],
    },
  ],
  faq: [
    {
      q: "Which games are in Big Bet Mix?",
      a: "At the WSOP there are traditionally seven: Big O, no-limit hold'em, no-limit 2-7 single draw, pot-limit Omaha hi-lo, no-limit Five Card Draw, pot-limit Omaha and pot-limit 2-7 triple draw. The set can change from year to year and from venue to venue.",
    },
    {
      q: "How does Big Bet Mix differ from 8-Game?",
      a: "8-Game has six limit games and two big-bet ones. Big Bet Mix has not a single limit game, and no stud games either (games where some of each player's cards are face up).",
    },
    {
      q: "How much can you bet in pot-limit?",
      a: "No more than the pot, counting your call: call the opponent's bet and add everything that is now in the pot. The formula: three times the opponent's bet plus the pot before it.",
    },
    {
      q: "How often does the game change?",
      a: "It depends on the organizer: each game runs for the same number of hands, and exactly how many is stated in the tournament rules. In cash games, usually after an orbit of the button.",
    },
    {
      q: "What should I learn first?",
      a: "If you play hold'em and PLO, start with 2-7: both versions, single and triple draw, share the same hand rankings. Then Omaha hi-lo and Big O: they are built on one rule, \"two cards from your hand, three from the board\".",
    },
    {
      q: "Where can I play Big Bet Mix?",
      a: "Live, at the WSOP in Las Vegas and in the cash games of big casinos. Online, mixed big-bet games appear on room schedules during online series.",
    },
  ],
  related: ["8-game", "dealers-choice", "big-o", "2-7-single-draw"],
  tile: {
    text: "A mix without a single limit game: hold'em, Omaha and draw games in rotation, and a bet is your whole stack or the size of the pot.",
    tone: "brown",
    cards: ["Ah", "Kh"],
    abbr: "BB",
  },
  seo: {
    title: "Big Bet Mix poker rules",
    description:
      "Big Bet Mix rules: seven no-limit and pot-limit games in rotation, how to work out the maximum bet, a sample hand and the WSOP event.",
  },
} satisfies LearnPage;

export default page;
