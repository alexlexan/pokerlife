// Frame 4r8oMePnzc (desktop) / EwwnII2zHI (mobile). Keep the structure identical to ru/omaha-hi-lo.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "omaha-hi-lo",
  title: "Omaha Hi-Lo",
  h1: "Omaha Hi-Lo (8 or Better): rules and how to play",
  subtitle: "Omaha Hi-Lo · Omaha 8 or Better",
  level: "advanced",
  minutes: 16,
  prereq: "Read the Omaha rules first: this game adds to them",
  updated: "2026-12-22",
  lead: "The cards are the same as in Omaha, and the betting is more often fixed-limit. The main difference is who wins the pot: it is split in half between the best high hand and the best low hand (five different cards, eight or lower). So every hand is played for two prizes at once, and the best players try to win both.",
  sections: [
    {
      id: "quick",
      title: "The short version",
      blocks: [
        {
          t: "grid",
          items: [
            { value: "4", title: "Hole cards", text: "As in Omaha: four cards face down and five on the board." },
            { value: "½", title: "A split pot", text: "One half goes to the high hand, the other to the low hand." },
            { value: "8", title: "The low qualifier", text: "Five different cards, the highest one no higher than an eight." },
            { value: "2+3", title: "For each hand", text: "Two from your hand and three from the board, separately for the high and the low." },
          ],
        },
      ],
    },
    {
      id: "what",
      title: "What is Omaha Hi-Lo?",
      blocks: [
        {
          t: "p",
          text: "The game goes by many names: **Omaha Hi-Lo**, **Omaha 8 or Better**, **O8** for short, and **PLO8** in its pot-limit version. \"Eight or better\" is the key condition: a low hand counts only if it has no card higher than an eight.",
        },
        {
          t: "p",
          text: "The high hand is made by the usual ranking: from the royal flush down to high card. The low hand is the opposite: the lower the cards, the better. The ace plays as one in a low hand, and straights and flushes don't hurt it. You don't have to declare which half you are playing for: at [showdown](/learn/glossary/showdown) the cards speak for themselves.",
        },
        {
          t: "p",
          text: "There are two to ten players at the table. If nobody has a qualifying low, the pot isn't split and the high hand takes all of it.",
        },
      ],
    },
    {
      id: "flow",
      title: "How a hand plays out",
      blocks: [
        {
          t: "p",
          text: "The order is the same as in [Omaha](/learn/omaha) and Hold'em: the [button](/learn/glossary/button), the small and big [blinds](/learn/glossary/blinds), four betting rounds. The only difference is that when you judge your hand, you are always thinking about two halves of the pot.",
        },
        { t: "h3", text: "Round 1. Preflop" },
        { t: "p", text: "Everyone gets four cards face down. The player to the left of the big blind acts first." },
        {
          t: "pokerTable",
          street: "Preflop · limit 100/200",
          pot: "350",
          board: [],
          seats: [
            { pos: 1, name: "You", stack: "9,800", bet: "200", state: "active", cards: ["As", "2s", "3h", "Kh"] },
            { pos: 3, name: "Player 3", stack: "10,000", marker: "D", cards: ["xx", "xx", "xx", "xx"] },
            { pos: 4, name: "Player 4", stack: "9,950", bet: "50", marker: "SB", cards: ["xx", "xx", "xx", "xx"] },
            { pos: 5, name: "Player 5", stack: "9,900", bet: "100", marker: "BB", cards: ["xx", "xx", "xx", "xx"] },
          ],
          caption:
            "Blinds 50/100. You hold A♠ 2♠ 3♥ K♥, a great hand for both halves. You act first after the big blind and raise to 200: in limit, a raise is exactly one bet. The button and the blinds still have to decide.",
        },
        { t: "h3", text: "Round 2. Flop" },
        {
          t: "p",
          text: "Three community cards and a betting round. The first player still in the hand to the left of the button acts first. Count how many cards of eight or lower are on the [flop](/learn/glossary/flop): for a low hand there must be **three different** such cards on the board by the [river](/learn/glossary/river). If there are none on the flop, there will be no low in this hand, since the [turn](/learn/glossary/turn) and river add two at most.",
        },
        { t: "h3", text: "Rounds 3–4. Turn and river" },
        {
          t: "p",
          text: "The fourth and fifth community cards, with a betting round after each. In the limit version the bet doubles on the turn. After the river comes the showdown and the pot is split.",
        },
      ],
    },
    {
      id: "limits",
      title: "Bets and limits",
      blocks: [
        {
          t: "p",
          text: "Omaha Hi-Lo is played in two formats. In mixed games and live poker it is usually **fixed-limit**. Online and in some World Series of Poker (WSOP, the biggest series in the world, held every summer in Las Vegas) events it is [pot-limit](/learn/glossary/nl-pl-fl), like regular Omaha. You'll occasionally see a no-limit version too.",
        },
        {
          t: "table",
          head: ["Format", "How much you can bet", "Example"],
          rows: [
            [
              "Limit (O8)",
              "[Preflop](/learn/glossary/preflop) and flop use the small bet, turn and river the big bet. One bet and up to three raises per round.",
              "Limit 100/200: bets of 100, then 200",
            ],
            ["Pot-limit (PLO8)", "No more than the size of the pot. Counted the same way as in regular Omaha.", "With 1,000 in the pot, a bet of up to 1,000"],
            [
              "Blinds",
              "In limit the small blind is half the small bet and the big blind is one full small bet.",
              "At 100/200 the blinds are 50/100",
            ],
          ],
        },
        {
          t: "callout",
          tone: "tip",
          title: "Why limit.",
          text: "In hi-lo the pot is often split, and winning all of it is hard. Fixed bets keep the game calmer: a mistake costs you one bet, not your whole stack.",
        },
      ],
    },
    {
      id: "hands",
      title: "High and low hands",
      blocks: [
        {
          t: "p",
          text: "At showdown everyone builds **two hands** with the 2 + 3 rule: exactly two hole cards and exactly three board cards. For the high and the low you can use **different** pairs of hole cards, or the same ones.",
        },
        { t: "p", text: "The conditions for a low hand:" },
        {
          t: "list",
          items: [
            "all five cards are **different ranks**: a low hand can't contain a pair;",
            "the highest card is **an eight or lower**;",
            "the ace counts as one, and straights and flushes are ignored.",
          ],
        },
        { t: "p", text: "**Hand** {As} {2c} {Ks} {Qh}" },
        { t: "p", text: "**Board** {3s} {4s} {6d} {8s} {Jh}" },
        { t: "p", text: "**High** {As} {Ks} {8s} {4s} {3s}: ace-high flush, A♠ K♠ from your hand" },
        { t: "p", text: "**Low** {6d} {4s} {3s} {2c} {As}: 6-4-3-2-A, A♠ 2♣ from your hand" },
        {
          t: "callout",
          tone: "tip",
          title: "Both halves.",
          text: "For the high hand you use A♠ K♠, for the low A♠ 2♣. On this board nobody can have a hand stronger than an ace-high flush (there is no pair on the board) or a better low than 6-4-3-2-A. You have [the nuts](/learn/glossary/nuts), the best possible hand on this board, both ways, so you will most likely take the whole pot. This is called a [scoop](/learn/glossary/scoop). But if your opponent also holds A-2, you have to share the low half with them, and you get three quarters of the pot.",
        },
        { t: "p", text: "**Hand** {Ah} {9d} {Qc} {Kd}" },
        { t: "p", text: "**Board** {3s} {5d} {7c} {Jh} {Ks}" },
        {
          t: "callout",
          tone: "warn",
          title: "No low.",
          text: "There are three low cards on the board, but you also need two cards of eight or lower from your hand, and you have only an ace. Your high hand is a pair of kings (K♦ A♥ from your hand, K♠ J♥ 7♣ from the board).",
        },
      ],
    },
    {
      id: "compare",
      title: "How to compare low hands",
      blocks: [
        {
          t: "p",
          text: "Low hands are compared **starting from the highest card**. The one whose highest card is lower wins. If the highest cards are equal, you compare the next ones, and so on to the end. A hand is named by its top card: a seven low is a low hand with a seven on top.",
        },
        {
          t: "versus",
          sep: "vs",
          sides: [
            {
              cards: [
                { c: "7h", state: "win" },
                { c: "6c", state: "win" },
                { c: "4d", state: "win" },
                { c: "3s", state: "win" },
                { c: "2h", state: "win" },
              ],
              title: "Hand 1",
              note: "",
              win: true,
            },
            {
              cards: [
                { c: "8s", state: "dim" },
                { c: "4c", state: "dim" },
                { c: "3h", state: "dim" },
                { c: "2d", state: "dim" },
                { c: "Ac", state: "dim" },
              ],
              title: "Hand 2",
              note: "",
            },
          ],
          board: [],
        },
        {
          t: "callout",
          tone: "tip",
          title: "7-6-4-3-2 wins.",
          text: "The comparison starts from the top card: a seven is lower than an eight, and that settles it. The ace and the deuce in the second hand change nothing.",
        },
        {
          t: "versus",
          sep: "vs",
          sides: [
            {
              cards: [
                { c: "7d", state: "win" },
                { c: "5s", state: "win" },
                { c: "3c", state: "win" },
                { c: "2s", state: "win" },
                { c: "Ah", state: "win" },
              ],
              title: "Hand 1",
              note: "",
              win: true,
            },
            {
              cards: [
                { c: "7c", state: "dim" },
                { c: "5h", state: "dim" },
                { c: "4d", state: "dim" },
                { c: "2c", state: "dim" },
                { c: "As", state: "dim" },
              ],
              title: "Hand 2",
              note: "",
            },
          ],
          board: [],
        },
        {
          t: "callout",
          tone: "tip",
          title: "7-5-3-2-A wins.",
          text: "The sevens and the fives are equal, so the third card decides: a three is lower than a four.",
        },
        {
          t: "table",
          head: ["Rank", "Low hand", "What to know"],
          rows: [
            ["1", "**5-4-3-2-A**", "The [wheel](/learn/glossary/wheel), the best possible low. For the high hand it is also a straight."],
            ["2", "6-4-3-2-A", "The best \"six low\""],
            ["3", "6-5-3-2-A", "A five instead of a four is already a step worse"],
            ["7", "7-4-3-2-A", "The best \"seven low\""],
            ["56", "8-7-6-5-4", "The weakest hand that still makes the qualifier"],
            ["—", "9-4-3-2-A", "Not a low: the nine is above the qualifier"],
          ],
        },
        {
          t: "p",
          text: "There are 56 possible low hands in all. The best low possible on a given board is called **the nut low**.",
        },
      ],
    },
    {
      id: "showdown",
      title: "Showdown and splitting the pot",
      blocks: [
        {
          t: "p",
          text: "After the river the players show their cards. The dealer finds the best high hand and the best low hand and splits the pot in half. If one player wins both halves, they scoop the whole pot.",
        },
        {
          t: "pokerTable",
          street: "Showdown",
          board: ["2d", "5c", "7h", "Qs", "Kd"],
          seats: [
            {
              pos: 1,
              name: "Anna · high",
              stack: "wins 600",
              state: "winner",
              cards: [
                { c: "Kc", state: "win" },
                { c: "Kh", state: "win" },
                { c: "Qd", state: "dim" },
                { c: "Jd", state: "dim" },
              ],
            },
            { pos: 3, name: "Vika", stack: "folded on the river", state: "folded", cards: [] },
            {
              pos: 5,
              name: "Boris · low",
              stack: "wins 600",
              state: "winner",
              cards: [
                { c: "Ah", state: "win" },
                { c: "3s", state: "win" },
                { c: "4d", state: "dim" },
                { c: "9c", state: "dim" },
              ],
            },
          ],
          caption: "The 1,200 pot is split in half: 600 each to Anna and Boris.",
        },
        { t: "p", text: "**Anna, high** {Kc} {Kh} {Kd} {Qs} {7h}: three kings" },
        { t: "p", text: "**Boris, low** {7h} {5c} {3s} {2d} {Ah}: 7-5-3-2-A" },
        {
          t: "p",
          text: "Anna doesn't have two cards of eight or lower, so she has no low. Boris could have used A-4 from his hand (7-5-4-2-A) or 3-4 (7-5-4-3-2), but the best is **A-3**: 7-5-3-2-A. He has no high hand better than three kings.",
        },
        { t: "h3", text: "When there is no low" },
        {
          t: "p",
          text: "When the board has fewer than three different cards of eight or lower, for example 9♠ 10♥ J♣ 3♦ K♦, nobody can make a low. The pot isn't split: the best high hand takes all of it.",
        },
        { t: "h3", text: "The odd chip" },
        {
          t: "p",
          text: "If the pot doesn't split evenly, the extra chip goes to **the high hand**. With a 1,005 pot and a smallest chip denomination of 5, the high half gets 505 and the low half 500.",
        },
      ],
    },
    {
      id: "quarter",
      title: "Getting quartered",
      blocks: [
        {
          t: "p",
          text: "Low hands often tie: strong hi-lo hands are built around an ace with a deuce or a trey. Then the low half is split between the equal hands, and each gets **a quarter of the pot**. This is called getting [quartered](/learn/glossary/quartering). The high half is split the same way: if three players tie for the best high hand, each gets a sixth of the pot.",
        },
        { t: "p", text: "**Board** {2c} {3d} {8s} {Jh} {Kc}" },
        { t: "p", text: "**Anna** {As} {4h} {Kd} {Ks} · high: three kings · low: 8-4-3-2-A" },
        { t: "p", text: "**Boris** {Ad} {4c} {6h} {9s} · high: ace · low: 8-4-3-2-A" },
        {
          t: "table",
          caption: "A 1,200 pot: who put in how much and got how much",
          head: ["Player", "Put in", "High half", "Low half", "Result"],
          rows: [
            ["Anna", "600", "600", "300", "900 · **+300**"],
            ["Boris", "600", "—", "300", "300 · **−300**"],
          ],
        },
        {
          t: "p",
          text: "Boris made the same low as Anna but got back only half of his money. The lesson for a beginner: playing only for the low with A-2 or A-4 is dangerous, since your opponent can easily hold the same.",
        },
      ],
    },
    {
      id: "starting-hands",
      title: "Starting hands",
      blocks: [
        {
          t: "p",
          text: "The best hands give you a chance at **both halves**: an ace with small cards for the low plus suits or high cards for the high. A-2 and A-3 are especially valuable, the foundation of the best low hand.",
        },
        {
          t: "grid",
          items: [
            {
              title: "Strong",
              cards: ["As", "Ah", "2s", "3h"],
              text: "A-A-2-3 double-suited is the best hand in the game. Also A-2-3-K and A-2-4-5 with a suited ace.",
            },
            {
              title: "High only",
              cards: ["Ks", "Qs", "Jh", "Th"],
              text: "High connected cards. Playable if there are no low cards on the flop.",
            },
            {
              title: "Fold",
              cards: ["9c", "8d", "7s", "6h"],
              text: "Middle cards: too high for a good low and too weak for a high.",
            },
          ],
        },
        {
          t: "grid",
          items: [
            {
              title: "Best high-only hands",
              text: "A-A-K-K, A-A-Q-Q, K-K-Q-Q, A-A-J-10, K-Q-J-10. Stronger when the cards are suited in pairs. Good when there are few low cards on the board.",
            },
            {
              title: "Best low hands",
              text: "A-A-2-3, A-A-2-4, A-K-2-3, A-2-3-4, A-3-4-5. All of them have an ace and several different cards up to a five: the best low is made from them, and the board is less likely to counterfeit it.",
            },
          ],
        },
      ],
    },
    {
      id: "strategy",
      title: "Strategy for beginners",
      blocks: [
        {
          t: "p",
          text: "**Play for the whole pot.** Half a pot often barely pays back what you put in, and when you are quartered you lose money. The best hands to play are the ones where you have a chance at both the high and the low.",
        },
        {
          t: "p",
          text: "**Play for the nuts.** The second-best low is worth almost nothing here: with many players in the pot, someone will have better. Without an ace in your hand, your low is rarely the best.",
        },
        {
          t: "p",
          text: "**Look at the flop.** If it has two or three low cards, the pot will most likely be split. If it has none or one, only the high plays, and a hand like A-2-5-9 is worth almost nothing.",
        },
        {
          t: "p",
          text: "**Position still matters.** Late position helps you see how many opponents are fighting for each half before you put your money in.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "Counterfeiting.",
          text: "You hold A♠ 2♥ 9♣ K♦ and the flop is 3♣ 6♦ 7♠, so you have the best low right now, 7-6-3-2-A. The turn brings the 2♦: a deuce on the board counterfeits your deuce. An opponent with A-4 now has 6-4-3-2-A, and you have nothing to improve with. With a third small card in your hand, say a 4, you would have made the same 6-4-3-2-A. That is why A-2-3 and A-2-4 are stronger than a bare A-2.",
        },
        {
          t: "callout",
          tone: "tip",
          title: "How much to bet.",
          text: "Estimate what share of the pot you will take. Heads up: you have the nuts both ways, and your opponent has the same nut low. You get the high half and a quarter of the pot, 75%. If each of you adds 100 to the pot, you get 150 back from the 200, a net +50: bet and raise. The opposite case: you have only the nut low and your opponent has the high. From the same 200 you get 100 back and break even, and if they also hold the same low, you get only a quarter (50), so you lose 50. The nuts one way: bet less. The nuts both ways: bet more.",
        },
      ],
    },
    {
      id: "where",
      title: "Where it is played",
      blocks: [
        {
          t: "p",
          text: "**WSOP.** Every summer the schedule includes Omaha Hi-Lo events in both limit and pot-limit, including two $10,000 championships: the limit one and the pot-limit one (PLO8).",
        },
        {
          t: "p",
          text: "**Mixed games.** [HORSE](/learn/horse) is a mixed game of five poker variants in turn: Hold'em, Omaha Hi-Lo, Razz, Stud and Stud Hi-Lo; the O in it is limit Omaha Hi-Lo. It is also part of [8-Game](/learn/8-game), a rotation of eight games, and of other mixes where the game changes every few hands.",
        },
        {
          t: "p",
          text: "**Online.** Rooms most often offer the pot-limit PLO8, and also [Big O](/learn/big-o), hi-lo with five hole cards.",
        },
        {
          t: "p",
          text: "Similar games: **Stud Hi-Lo** has the same split pot and eight [qualifier](/learn/glossary/qualifier), but each player gets seven cards of their own and there are no community cards; **Razz** is played for low only, with no high half.",
        },
      ],
    },
    {
      id: "quiz",
      title: "Test yourself",
      blocks: [
        {
          t: "quizBanner",
          title: "Who takes what?",
          text: "10 Omaha Hi-Lo showdowns: find who takes the high and who takes the low.",
          href: "/learn/quiz/omaha-hi-lo",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Is Omaha Hi-Lo the same as Omaha 8 or Better?",
      a: "Yes, they are two names for one game; O8 is short for it, and PLO8 is its pot-limit version. \"Eight or better\" is the rule for the low hand: five different cards, none higher than an eight.",
    },
    {
      q: "Can one hand win both halves?",
      a: "Yes, and that is the main goal of the game. For example, the straight A-2-3-4-5 is a decent high hand and the best possible low at once.",
    },
    {
      q: "Do I have to declare which half I am playing for?",
      a: "No. The [cards speak](/learn/glossary/cards-speak) for themselves: at showdown the dealer finds each player's best high and best low hand.",
    },
    {
      q: "Can I use two different cards for the low hand?",
      a: "Yes. The high and the low are built independently: each uses its own two hole cards and its own three board cards.",
    },
    {
      q: "What if nobody has a low?",
      a: "The pot isn't split: the best high hand takes all of it. This happens when the board has fewer than three different cards of eight or lower, or nobody holds two suitable cards.",
    },
    {
      q: "Is the ace high or low?",
      a: "Both. In a high hand the ace is above the king; in a low hand it counts as one.",
    },
    {
      q: "Do straights and flushes hurt a low hand?",
      a: "No. 5♥ 4♥ 3♥ 2♥ A♥ is the best possible low, even though for the high it is a straight flush. Only pairs hurt.",
    },
    {
      q: "Who gets the odd chip?",
      a: "If the pot doesn't divide into two equal halves, the odd chip goes to the high hand.",
    },
    {
      q: "How is Omaha Hi-Lo different from Stud Hi-Lo?",
      a: "The qualifier and the split are the same, but stud has no community cards and no 2 + 3 rule: everyone builds five cards from their own seven, and any five for both the high and the low.",
    },
  ],
  related: ["omaha", "big-o", "stud-hi-lo"],
  tile: {
    text: "The same cards as in Omaha, but the pot is split between the best high hand and the best low hand.",
    tone: "blue",
    cards: ["As", "2s", "3h", "Kh"],
    abbr: "O8",
  },
  seo: {
    title: "Omaha Hi-Lo rules: how to play Omaha 8 or Better",
    description:
      "How to play Omaha Hi-Lo (O8, PLO8): the high and low hands, the eight-or-better rule, how to compare lows and split the pot, plus starting hands.",
  },
} satisfies LearnPage;

export default page;
