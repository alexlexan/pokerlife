// Frame 8wT6AMR33n (desktop) / JAkYPYaUkL (mobile). Keep the structure identical to ru/omaha.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "omaha",
  title: "Omaha",
  h1: "How to play Omaha: the rules and the key difference from Hold'em",
  subtitle: "Omaha · Pot-Limit Omaha (PLO)",
  level: "intermediate",
  minutes: 14,
  prereq: "Read Hold'em first: Omaha is built on it",
  updated: "2026-12-22",
  lead: "The second most popular poker game in the world and a favorite of high rollers. The table, the [blinds](/learn/glossary/blinds) and the betting rounds are the same as in Hold'em. The difference is in the cards: you hold four, and you must play exactly two of them. That one rule makes hands stronger, pots bigger and showdowns a common trap for newcomers.",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            { value: "4", title: "Four hole cards", text: "Everyone gets four cards face down instead of two." },
            { value: "5", title: "Five on the board", text: "[Flop](/learn/glossary/flop), turn and river, just like Hold'em." },
            { value: "2+3", title: "Exactly two and three", text: "Your hand is made of two hole cards and three board cards. No exceptions." },
            { value: "PL", title: "Pot-limit", text: "You can usually bet up to the size of the pot, not your whole stack at once." },
          ],
        },
        {
          t: "p",
          text: "If you know Hold'em, there is one rule to learn and one adjustment to make: a straight is no longer a monster here, and a flush often loses to a higher flush.",
        },
      ],
    },
    {
      id: "what",
      title: "What is Omaha?",
      blocks: [
        {
          t: "p",
          text: "Omaha is a community-card poker game, like Hold'em. Two to ten players sit at a table, most often six. It is usually played [pot-limit](/learn/glossary/nl-pl-fl), so the full name is Pot-Limit Omaha, or **PLO**. You'll find plenty of it in online cash games (non-tournament games where chips are real money and you can sit down and leave at any time), at the World Series of Poker (WSOP, the biggest series in the world, held every summer in Las Vegas), on the Triton high-roller series with some of the highest buy-ins in poker, and in mixed games, where several poker variants are played in turn.",
        },
        {
          t: "p",
          text: "Four hole cards give you six possible two-card combinations, so you effectively hold six Hold'em hands at once. That is the defining feature of the game: your opponents hold strong hands far more often, and betting big with a pair or two pair, which feels normal in Hold'em, gets expensive here.",
        },
      ],
    },
    {
      id: "rule",
      title: "The key rule: 2 + 3",
      blocks: [
        {
          t: "p",
          text: "Your hand is always made of **exactly two hole cards** and **exactly three board cards**. You can't use one hole card and four board cards, or three and two, and you can't \"play the board\" (make a hand from the five community cards alone). This rule trips up even players who have been playing Hold'em for years, so here are three classic traps.",
        },
        { t: "p", text: "**Hand** {Ah} {Qs} {Jd} {Tc}" },
        { t: "p", text: "**Board** {Kh} {9h} {4h} {2h} {7s}" },
        {
          t: "callout",
          tone: "warn",
          title: "Not a flush.",
          text: "There are four hearts on the board, but you must use two hole cards and you hold only one heart. In Hold'em this would be an ace-high flush. There is no straight either: the board and your hole cards don't line up for one. Your best hand is **high card**.",
        },
        { t: "p", text: "**Hand** {Ks} {3d} {3c} {4h}" },
        { t: "p", text: "**Board** {9c} {Td} {Js} {Qh} {2d}" },
        {
          t: "callout",
          tone: "warn",
          title: "Not a straight.",
          text: "A straight 9-10-J-Q-K needs one king from your hand and four cards from the board, which isn't allowed. You can take any two of your four cards: K-3, K-4, 3-3 or 3-4, but none of these pairs makes a straight with three board cards. Your best hand is **a pair of threes**.",
        },
        { t: "p", text: "**Hand** {8s} {8h} {8d} {Kc}" },
        { t: "p", text: "**Board** {8c} {5h} {Jd} {2s} {Ac}" },
        {
          t: "callout",
          tone: "warn",
          title: "Not quads.",
          text: "Three eights in your hand and one on the board, but you can use only two from your hand. You end up with **three eights**: two from your hand and the 8♣ from the board. That is why three cards of the same rank in your hand is a bad holding in Omaha.",
        },
      ],
    },
    {
      id: "flow",
      title: "How a hand plays out",
      blocks: [
        {
          t: "p",
          text: "Apart from the number of cards, everything works as in Hold'em: the [button](/learn/glossary/button), the small and big blinds to its left, four betting rounds. If you haven't read the Hold'em rules yet, start there: it walks through every round on a table.",
        },
        { t: "h3", text: "Round 1. Preflop" },
        {
          t: "p",
          text: "Everyone gets four cards face down. The player to the left of the big blind acts first. You can fold, call the big blind or raise, but no more than the size of the pot.",
        },
        {
          t: "pokerTable",
          street: "Preflop",
          pot: "500",
          board: [],
          seats: [
            { pos: 1, name: "You", stack: "9,650", bet: "350", state: "active", cards: ["As", "Ks", "Qh", "Jh"] },
            { pos: 3, name: "Player 3", stack: "10,000", marker: "D", cards: [] },
            { pos: 4, name: "Player 4", stack: "9,950", bet: "50", marker: "SB", cards: [] },
            { pos: 5, name: "Player 5", stack: "9,900", bet: "100", marker: "BB", cards: ["xx", "xx", "xx", "xx"] },
          ],
          caption:
            "A♠ K♠ Q♥ J♥ is a strong hand: double-suited and fully connected. You act first and raise pot, to 350. Next up are the button, then the small and big blinds.",
        },
        { t: "h3", text: "Rounds 2–4. Flop, turn and river" },
        {
          t: "p",
          text: "The dealer turns over three community cards, then a fourth and a fifth, with a betting round after each. From the flop on, the first player still in the hand to the left of the button acts first. With this many cards, almost every flop gives someone a strong **draw**: an unfinished hand that needs one more card to make a straight or a flush.",
        },
        {
          t: "p",
          text: "**A draw is often the favorite.** In Hold'em a **set** (three of a kind made from a pocket pair and one matching board card) is almost always far ahead on the flop. In Omaha four hole cards can give your opponent several draws at once: a wraparound straight draw plus a flush draw. Against a [set](/learn/glossary/set), a hand like that wins more often than it loses.",
        },
        { t: "p", text: "**You** {Js} {Jc} {9h} {9c}" },
        { t: "p", text: "**Opponent** {Kh} {Qh} {Ts} {8s}" },
        { t: "p", text: "**Flop** {Jh} {9d} {3h}" },
        {
          t: "callout",
          tone: "warn",
          title: "The set is behind.",
          text: "You have top set: three jacks (J♠ J♣ from your hand and J♥ from the board). Your opponent has nothing yet, but any king, queen, ten, eight or seven gives them a straight, and any heart gives them a flush. If all the chips go in on the flop, your opponent wins about 60% of the time and you win about 40%: the set mostly gets there by filling up to a full house or quads.",
        },
      ],
    },
    {
      id: "bets",
      title: "Pot-limit betting",
      blocks: [
        {
          t: "p",
          text: "The maximum bet is **the size of the pot**. If someone has already bet, count it like this: first mentally call the bet, then raise by the whole resulting pot. The minimum bet is the big blind, and the minimum raise works as in Hold'em.",
        },
        {
          t: "table",
          head: ["Situation", "How to count", "Maximum"],
          rows: [
            ["[Preflop](/learn/glossary/preflop), blinds 50/100, you act first", "Call 100 → the pot is 250 → raise by 250", "Raise to 350"],
            ["Flop, pot 1,000, no bets yet", "A bet the size of the pot", "Bet 1,000"],
            ["Flop, pot 1,000, opponent bet 500", "Call 500 → the pot is 2,000 → raise by 2,000", "Raise to 2,500"],
          ],
        },
        {
          t: "callout",
          tone: "tip",
          title: "The dealer does the math.",
          text: "Say \"pot\" and the dealer will tell you the maximum amount. Online there is a Pot button for exactly this.",
        },
      ],
    },
    {
      id: "showdown",
      title: "Showdown",
      blocks: [
        {
          t: "p",
          text: "If two or more players are left after the [river](/learn/glossary/river), the cards are shown. The order is the same as in Hold'em: the last player to bet or raise on the river shows first. If everyone checked the river, the first active player to the left of the button shows first. Everyone makes the best five-card hand using the 2 + 3 rule, and the dealer checks that the hand was built correctly.",
        },
        {
          t: "pokerTable",
          street: "Showdown",
          pot: "4,800",
          board: [
            { c: "Kh", state: "win" },
            { c: "9h", state: "win" },
            { c: "4h", state: "win" },
            { c: "2h", state: "dim" },
            { c: "7s", state: "dim" },
          ],
          seats: [
            { pos: 1, name: "Anna · high card", stack: "thought she had a flush", cards: ["Ah", "Qs", "Jd", "Tc"] },
            {
              pos: 5,
              name: "Boris · king-high flush",
              stack: "12,400",
              marker: "BB",
              state: "winner",
              cards: [
                { c: "Qh", state: "win" },
                { c: "8h", state: "win" },
                { c: "5c", state: "dim" },
                { c: "5d", state: "dim" },
              ],
            },
          ],
          caption:
            "Anna holds the ace of hearts, but only one heart, so there is no flush. Boris uses Q♥ 8♥ from his hand and K♥ 9♥ 4♥ from the board and wins the 4,800 pot. He put in 2,400 of it himself, so his net win is +2,400 and his stack grows from 10,000 to 12,400.",
        },
      ],
    },
    {
      id: "vs-holdem",
      title: "How Omaha differs from Hold'em",
      blocks: [
        {
          t: "table",
          head: ["", "Hold'em", "Omaha"],
          rows: [
            ["Hole cards", "2", "4"],
            ["Cards you must use", "0, 1 or 2", "Exactly 2"],
            ["Usual betting structure", "No-limit", "Pot-limit"],
            ["Different starting hands", "1,326", "270,725"],
            ["How strong hands are", "A pair often wins", "To win a big pot you often need a straight, a flush or better"],
            [
              "Gap between hands preflop",
              "Big: AA against a random hand is an 85% favorite",
              "Small: even the best hand against a random hand is only about 70%",
            ],
          ],
        },
      ],
    },
    {
      id: "starting-hands",
      title: "Starting hands",
      blocks: [
        {
          t: "p",
          text: "A good Omaha hand is **four cards that work together**: every pair of them can make something. Suited cards are valuable (best of all double-suited: two cards of each of two suits), as are cards that connect and high pairs.",
        },
        {
          t: "grid",
          items: [
            {
              title: "Best hand",
              cards: ["As", "Ah", "Ks", "Kh"],
              text: "Two high pairs, double-suited: it makes sets, ace-high flushes and straights.",
            },
            {
              title: "Rundown",
              cards: ["Jc", "Td", "9c", "8d"],
              text: "Four cards in a row, for example J-10-9-8, better double-suited: lots of straights on any connected flop.",
            },
            {
              title: "Fold",
              cards: ["Kc", "8h", "5d", "2s"],
              text: "Four different suits and gaps between the cards: no flush, no straight.",
            },
          ],
        },
        {
          t: "p",
          text: "A common beginner mistake is to play **four aces** or **three cards of the same rank**: you can use only two cards from your hand, so the rest just get in the way. Another is overvaluing a non-nut flush: if there are three cards of one suit on the board, someone often has a higher flush than yours.",
        },
      ],
    },
    {
      id: "hi-lo",
      title: "Omaha Hi-Lo",
      blocks: [
        {
          t: "p",
          text: "In the **hi-lo** version ([Omaha Hi-Lo](/learn/omaha-hi-lo), or Omaha 8 or Better) the pot is split in half: one half goes to the best high hand, the other to the best **low** hand. A low hand is five different cards of eight or lower, with the ace counting as one; the best low is A-2-3-4-5. Straights and flushes don't hurt a low hand.",
        },
        {
          t: "p",
          text: "The 2 + 3 rule applies to each half separately: you can use different hole cards for the high hand and for the low hand. If there aren't at least three different cards of eight or lower on the board, nobody has a low and the high hand takes the whole pot. Winning both halves, the whole pot, is called a [scoop](/learn/glossary/scoop), and it's what every hi-lo player is after.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Example.",
          text: "The board is A♦ 3♣ 6♥ 9♠ K♦. You hold 2♠ 4♥ K♣ Q♦ and your opponent holds A♠ A♥ 7♣ 8♣. Low hand: you use 2-4 from your hand and A-3-6 from the board, making 6-4-3-2-A; your opponent uses 8-7 and the same A-3-6, making 8-7-6-3-A, which is worse. High hand: your opponent has three aces, you have a pair of kings. The pot is split: the high half goes to your opponent, the low half to you.",
        },
      ],
    },
    {
      id: "variants",
      title: "Other variants",
      blocks: [
        {
          t: "p",
          text: "**Five-card Omaha (5-Card PLO)** gives you five hole cards, the same 2 + 3 rule, and even stronger hands. [Big O](/learn/big-o) is five-card Omaha played hi-lo. **Six-card Omaha** adds one more hole card and is popular online. Omaha Hi-Lo is part of the mixed games [HORSE](/learn/horse) (five games in rotation: Hold'em, Omaha Hi-Lo, Razz, Stud and Stud Hi-Lo) and [8-Game](/learn/8-game) (eight games in rotation, including PLO and Omaha Hi-Lo).",
        },
      ],
    },
    {
      id: "position",
      title: "Position and blockers",
      blocks: [
        {
          t: "p",
          text: "[Position](/learn/glossary/position) matters in Omaha even more than in Hold'em. Bets are capped at the size of the pot, so the pot grows gradually and you have to make a decision on every [street](/learn/glossary/street). Almost every flop gives someone a draw, and the player who acts last sees what everyone else does before putting chips in. Hence a simple rule: play more hands from the button and late position, and only strong connected ones from early position.",
        },
        {
          t: "p",
          text: "[The nuts](/learn/glossary/nuts) is the best possible hand on a given board. Each opponent holds six two-card combinations, so whatever the nuts is on a given board, someone has it far more often than in Hold'em. A non-nut flush or a low-end straight in a three- or four-way pot is often already beaten. Before putting a lot of chips in, ask yourself: what is the best hand right now, and does it beat mine?",
        },
        {
          t: "p",
          text: "**Two pair is overrated.** In Hold'em [two pair](/learn/glossary/two-pair) on the flop is a strong hand; in Omaha it often isn't: your opponents hold six two-card combinations each, so a set, a straight or a flush against you comes up all the time, and two pair can only improve to a full house. This is one of the main mistakes of players coming from Hold'em: be careful with two pair against big bets.",
        },
        {
          t: "p",
          text: "**Semi-bluffing with a big draw.** A semi-bluff is a bet with a hand that is weak now but can become the best. As in the set example above, a big draw (a wraparound straight draw plus a flush draw) can be the favorite in Omaha even against a made hand. That is why experienced players bet and raise with such draws on the flop: your opponent may fold, and if they call you still have plenty of chances to make your hand.",
        },
        {
          t: "p",
          text: "**A blocker** is a card in your hand that stops your opponent from making a certain hand. If there are three spades on the board and you hold the A♠, nobody has the ace-high flush: that card is no longer in the deck. A [blocker](/learn/glossary/blocker) helps you bluff (your opponent can't have the nut flush) and decide whether to call (they have fewer of the strongest hands). But a blocker isn't a hand: a lone A♠ without a second spade gives you no flush.",
        },
        { t: "p", text: "**You** {6s} {5h} {Qd} {3c}" },
        { t: "p", text: "**Opponent** {Jh} {Ts} {Ad} {4d}" },
        { t: "p", text: "**Board** {9c} {8d} {7h} {2s} {Kc}" },
        {
          t: "callout",
          tone: "warn",
          title: "A straight loses to a straight.",
          text: "You use 6♠ 5♥ from your hand and 9♣ 8♦ 7♥ from the board: a nine-high straight. Your opponent uses J♥ 10♠ and the same 9-8-7: a jack-high straight. That is **the nuts**: there is no pair on the board and no three cards of one suit, so neither a full house nor a flush is possible here, and nothing beats a jack-high straight. If you face heavy betting on a board like this, the low end of a straight is often a fold.",
        },
      ],
    },
    {
      id: "quiz",
      title: "Test yourself",
      blocks: [
        {
          t: "quizBanner",
          title: "Who won at Omaha?",
          text: "10 showdown hands: find the winner, and remember that exactly two hole cards play.",
          href: "/learn/quiz/omaha",
        },
      ],
    },
  ],
  faq: [
    {
      q: "What does PLO mean in poker?",
      a: "PLO is Pot-Limit Omaha: Omaha where a bet can't be bigger than the pot. It is the most common form of the game, so \"Omaha\" and \"PLO\" usually mean the same thing.",
    },
    {
      q: "Can I use just one card from my hand in Omaha?",
      a: "No. Exactly two from your hand and exactly three from the board, always, even if the hand would be stronger with one card.",
    },
    {
      q: "Can I \"play the board\" like in Hold'em?",
      a: "No. Even if there is a [royal flush](/learn/glossary/royal-flush) on the board, you still have to use two of your own cards and only three community cards.",
    },
    {
      q: "Why is Omaha almost always played pot-limit?",
      a: "Hands run close in strength and there are lots of draws. In no-limit the game would come down to all-ins on the flop; capping bets at the size of the pot leaves room for decisions on every street.",
    },
    {
      q: "What is the best starting hand?",
      a: "A♠ A♥ K♠ K♥: two top pairs, double-suited. But even this hand wins only about 70% of the time against a random hand. You can check any matchup in the [equity calculator](/learn/tools/equity).",
    },
    {
      q: "Are the hand rankings different in Omaha?",
      a: "No, the ranking is the same as in Hold'em, from the royal flush down to high card. Only the cards you can build them from change.",
    },
    {
      q: "How many players can sit at the table?",
      a: "Up to ten, but four cards per player is a lot: usually six play, and up to nine in live poker.",
    },
    {
      q: "What are PLO4, PLO5 and PLO6?",
      a: "Names based on the number of hole cards: four-card, five-card and six-card Omaha. Without a number, it means four-card Omaha.",
    },
  ],
  related: ["texas-holdem", "omaha-hi-lo", "big-o", "bomb-pots"],
  tile: {
    text: "Four cards in your hand, and you play exactly two of them. Bigger hands, bigger pots.",
    tone: "blue",
    cards: ["Kd", "Qd", "Jc", "Ts"],
    abbr: "PLO",
  },
  seo: {
    title: "How to play Omaha poker: PLO rules explained",
    description:
      "How to play Omaha: four hole cards, the exactly-two-plus-three rule, pot-limit betting, showdown and starting hands, and how PLO differs from Hold'em.",
  },
} satisfies LearnPage;

export default page;
